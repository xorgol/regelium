const S = (p, f = 'none') => `<svg viewBox="0 0 24 24" fill="${f}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const R = p => `<svg viewBox="0 0 24 24" stroke="#2a1c14" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const I = {
  food: R('<path fill="#c93a56" d="M12 21c-5 0-8-4-8-8 0-3 2-5 4.500-5 1.500 0 2.500.6 3.500 1.500C13 8.600 14 8 15.500 8 18 8 20 10 20 13c0 4-3 8-8 8z"/><path fill="#86a24e" d="M12 9c0-4 2-6 6-6 0 4-2 6-6 6z"/>'),
  wood: R('<path fill="#a97a45" d="M7 8l10-4c3 0 4 8 1 9L8 18z"/><ellipse fill="#e6c18a" cx="7" cy="13" rx="4" ry="5"/><path fill="none" d="M7 11.500a1.500 1.700 0 1 0 .1 0"/>'),
  gold: R('<ellipse fill="#c79a35" cx="12" cy="15.500" rx="8" ry="4.500"/><ellipse fill="#f3cf5e" cx="12" cy="10" rx="8" ry="4.500"/>'),
  stone: R('<path fill="#cfc8ba" d="M3 19l2-9 6-5 7 3 3 11z"/><path fill="#8f897d" d="M11 5l7 3 3 11h-7z"/>'),
  pop: S('<circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>'), menu: S('<path d="M5 6h14M5 12h14M5 18h14"/>'), x: S('<path d="M5 5l14 14M19 5L5 19"/>'),
  eye: S('<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z"/><circle cx="12" cy="12" r="3"/>'),
  film: S('<path d="M3 7h12v10H3zM15 11l6-3v8l-6-3"/>'),
  crown: S('<path d="M4 18L3 7l5 4 4-7 4 7 5-4-1 11z"/><path d="M5 21h14"/>'), idle: S('<path d="M5 9h14M8 9c0-6 8-6 8 0"/><circle cx="12" cy="12" r="3.500"/><path d="M6 21c0-3 2-5 6-5s6 2 6 5"/>'), army: S('<path d="M4 4l12 12M4 4v4M4 4h4M14 18l4-4M17 17l3 3M20 4L10 14M20 4v4M20 4h-4M10 18l-4-4M7 17l-3 3"/>'),
  lasso: S('<rect x="4" y="4" width="16" height="16" stroke-dasharray="3.500 3.500"/>'), stop: S('<rect x="6" y="6" width="12" height="12"/>'), shelter: S('<path d="M4 21V8h3v3h3V8h4v3h3V8h3v13zM10 21v-5h4v5"/>'), charge: S('<path d="M4 20L17 7M12 5h7v7M4 14v6h6"/>'),
  hold: S('<path d="M12 3l8 3v6c0 5-3 8-8 10-5-2-8-5-8-10V6z"/>'), out: S('<path d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4"/>'), bell: S('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4"/>'), rally: S('<path d="M6 21V4l12 4-12 5"/>'), trash: S('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>'), age: S('<path d="M12 3v18M6 9l6-6 6 6M5 21h14"/>'),
};
