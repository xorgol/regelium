// Regelium relay: passes messages between the players of one room. It keeps no
// match data, only a room's host key while the room is open.
//
// Host frames:  "id:text" to one guest, "*:text" to all, "x:id" drop, "end" close the room
// To the host:  "=id,id" who is here, "+id" joined, "-id" left, "id:text" from a guest
// To a guest:   "h1" / "h0" host present or away, ":text" from the host
import { DurableObject } from 'cloudflare:workers';
const SITES = ['https://xorgol.github.io'], LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const AWAY = 10 * 60e3, GUESTS = 6, MAX = 70000, RATE = { host: 600, guest: 80 };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = url.pathname.match(/^\/room\/([A-Z2-9]{5})$/), from = req.headers.get('Origin');
    if (from && !SITES.includes(from) && !LOCAL.test(from)) return new Response('Not allowed', { status: 403 });
    if (!m || req.headers.get('Upgrade') !== 'websocket') return new Response('Regelium relay', { status: m ? 426 : 200 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  get host() { return this.ctx.getWebSockets('host').find(w => w.readyState === 1 && !w.deserializeAttachment()?.old); }
  get guests() { return this.ctx.getWebSockets('guest').filter(w => w.readyState === 1); }
  tell(ws, s) { try { ws?.send(s); } catch { /* closing */ } }

  async fetch(req) {
    const q = new URL(req.url).searchParams, asHost = q.get('as') === 'host', key = await this.ctx.storage.get('key'), [client, ws] = Object.values(new WebSocketPair());
    const refuse = (code, why) => { ws.accept(); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (asHost) {
      const mine = q.get('key') || ''; if (!/^[A-Z2-9]{16,40}$/.test(mine)) return refuse(4002, 'bad key'); if (key && key !== mine) return refuse(4001, 'taken');
      if (!key) await this.ctx.storage.put('key', mine); await this.ctx.storage.deleteAlarm();
      const old = this.host; if (old) { old.serializeAttachment({ old: 1 }); old.close(4000, 'replaced'); }
      this.ctx.acceptWebSocket(ws, ['host']); ws.serializeAttachment({ host: 1 }); this.tell(ws, '=' + this.guests.map(g => g.deserializeAttachment().id).join()); for (const g of this.guests) this.tell(g, 'h1');
    } else {
      if (!key) return refuse(4004, 'no room'); if (this.guests.length >= GUESTS) return refuse(4003, 'full');
      const id = crypto.randomUUID().slice(0, 8); this.ctx.acceptWebSocket(ws, ['guest']); ws.serializeAttachment({ id }); const h = this.host; this.tell(h, '+' + id); this.tell(ws, h ? 'h1' : 'h0');
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  busy(ws, who) { const s = Date.now() / 1000 | 0, r = this.rate.get(ws); if (!r || r[0] !== s) { this.rate.set(ws, [s, 1]); return false; } return ++r[1] > RATE[who]; }
  async webSocketMessage(ws, d) {
    const a = ws.deserializeAttachment() || {}; if (a.old) return; if (typeof d !== 'string' || d.length > MAX || this.busy(ws, a.host ? 'host' : 'guest')) return ws.close(4008, 'too much');
    if (!a.host) return this.tell(this.host, a.id + ':' + d);
    if (d === 'end') return this.end(); const i = d.indexOf(':'), to = d.slice(0, i), rest = d.slice(i + 1); if (i < 1) return;
    if (to === '*') { for (const g of this.guests) this.tell(g, ':' + rest); return; }
    const g = this.guests.find(w => w.deserializeAttachment().id === (to === 'x' ? rest : to)); if (!g) return; if (to === 'x') g.close(4005, 'dropped'); else this.tell(g, ':' + rest);
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { } await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    this.rate.delete(ws); const a = ws.deserializeAttachment() || {}; if (a.old) return; if (!a.host) return this.tell(this.host, '-' + a.id);
    if (this.host && this.host !== ws) return; for (const g of this.guests) this.tell(g, 'h0'); if (await this.ctx.storage.get('key')) await this.ctx.storage.setAlarm(Date.now() + AWAY); // the host has a while to come back
  }
  async alarm() { if (!this.host) await this.end(); }
  async end() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); for (const w of this.ctx.getWebSockets()) { if (w.deserializeAttachment()?.host) w.serializeAttachment({ old: 1 }); try { w.close(4010, 'room closed'); } catch { } } }
}
