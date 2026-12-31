// The province of Parma. North is up on screen, so on the grid it runs towards
// the corner (0, 0). Coordinates are latitude, longitude. River courses are the
// modern ones, simplified from OpenStreetMap (ODbL); the medieval Po differed.
export const PLACES = {
  'Parma': [44.80, 10.33], 'Fidenza': [44.87, 10.06], 'Busseto': [44.98, 10.04], 'San Secondo': [44.92, 10.23], 'Colorno': [44.93, 10.38], 'Torrechiara': [44.66, 10.27],
  'Fornovo': [44.69, 10.10], 'Bardi': [44.63, 9.73], 'Compiano': [44.50, 9.66], 'Borgo Val di Taro': [44.49, 9.77], 'Berceto': [44.51, 9.99], 'Corniglio': [44.48, 10.08],
  'Salsomaggiore': [44.82, 9.98], 'Passo della Cisa': [44.47, 9.93], 'Monte Orsaro': [44.41, 9.99], 'Monte Sillara': [44.37, 10.06], 'Fontevivo': [44.86, 10.18],
  'Guardasone': [44.622, 10.402], 'Sala Baganza': [44.71, 10.23], 'Sissa': [44.95, 10.265], 'Pontremoli': [44.376, 9.88],
};
// half width in tiles for the whole province, whether it can be waded, course
export const RIVERS = {
  Po: { w: 1.9, deep: 1, p: [[45.10, 9.80], [45.05, 9.95], [45.04, 10.05], [45.02, 10.10], [45.03, 10.20], [45.01, 10.25], [44.97, 10.35], [44.99, 10.40], [44.93, 10.50], [44.92, 10.70]] },
  Taro: { w: 1.4, p: [[44.43, 9.49], [44.48, 9.70], [44.52, 9.85], [44.61, 9.98], [44.72, 10.12], [44.80, 10.21], [44.89, 10.25], [45.00, 10.26]] },
  Ceno: { w: .9, p: [[44.49, 9.50], [44.53, 9.59], [44.62, 9.73], [44.67, 9.84], [44.69, 10.09]] },
  Parma: { w: 1, p: [[44.43, 10.04], [44.49, 10.11], [44.58, 10.25], [44.72, 10.34], [44.77, 10.325], [44.79, 10.32], [44.81, 10.323], [44.90, 10.32], [44.93, 10.38], [44.94, 10.44]] },
  Baganza: { w: .8, p: [[44.45, 9.98], [44.52, 10.00], [44.58, 10.04], [44.60, 10.12], [44.72, 10.24], [44.765, 10.295], [44.79, 10.32]] },
  Enza: { w: 1, p: [[44.33, 10.14], [44.41, 10.22], [44.50, 10.34], [44.68, 10.42], [44.80, 10.43], [44.88, 10.47], [44.92, 10.52]] },
  Stirone: { w: .8, p: [[44.72, 9.92], [44.78, 9.87], [44.85, 9.99], [44.878, 10.05], [44.92, 10.11], [44.97, 10.23]] },
};
const P = PLACES, EMILIA = [[44.95, 9.85], [44.92, 9.95], P.Fidenza, [44.83, 10.20], P.Parma, [44.74, 10.47], [44.70, 10.60]];
const FRANCIGENA = [P.Fidenza, [44.78, 10.06], P.Fornovo, [44.60, 10.02], P.Berceto, P['Passo della Cisa'], [44.42, 9.90], P.Pontremoli];
const ROADS = [EMILIA, FRANCIGENA, [P.Busseto, P.Fidenza], [P.Busseto, P['San Secondo'], P.Colorno], [[45.06, 10.42], P.Colorno, P.Parma], [P.Parma, P.Torrechiara, [44.58, 10.20], P.Corniglio], [P.Fornovo, [44.66, 9.90], P.Bardi, P.Compiano, P['Borgo Val di Taro'], P.Berceto], [P.Berceto, P.Corniglio], [P.Parma, [44.71, 10.37], P.Guardasone, [44.54, 10.36]], [P.Parma, P['Sala Baganza'], P.Fornovo]];
// watersheds between the valleys, with the half width of the high ground in km
export const RIDGES = [
  [2.3, [[44.70, 9.46], [44.72, 9.60], [44.765, 9.72], [44.76, 9.85], [44.73, 9.98]]], // north of the Ceno
  [2.6, [[44.485, 9.50], [44.515, 9.60], [44.56, 9.70], [44.585, 9.80], [44.63, 9.90], [44.665, 10.00]]], // between Ceno and Taro
  [2.3, [[44.47, 9.90], [44.52, 9.925], [44.57, 10.00], [44.65, 10.065]]], // between Taro and Baganza
  [1.5, [[44.54, 10.09], [44.60, 10.19]]], // between Baganza and Parma
  [2.0, [[44.41, 10.13], [44.50, 10.24], [44.59, 10.34]]], // between Parma and Enza
];
export const VIEWS = {
  province: {
    at: [44.70, 10.03], R: 61, roads: ROADS, hills: 1, bend: 3,
    seats: { parma: [44.80, 10.385], pallavicino: [44.955, 10.035], rossi: [44.46, 10.065], landi: [44.665, 9.72], correggio: [44.615, 10.395], sanvitale: [44.715, 10.225], terzi: [44.945, 10.27], malaspina: [44.376, 9.88] }, villages: [P.Colorno, P.Torrechiara, P.Fornovo, P['Borgo Val di Taro'], P.Salsomaggiore],
    marks: Object.keys(P).filter(k => k !== 'Fontevivo').map(k => [k, ...P[k]]), rivers: [['Po', 45.01, 10.17], ['Taro', 44.77, 10.17], ['Ceno', 44.675, 9.92], ['Enza', 44.62, 10.40], ['Taro', 44.50, 9.80]],
  },
  borgo: { // Parma to Fidenza, along the Via Emilia
    at: [44.835, 10.205], R: 25, roads: [EMILIA, [P.Fidenza, [44.78, 10.06]], [P.Parma, P.Torrechiara], [P.Fidenza, P.Busseto], [P.Parma, P.Colorno], [P.Fidenza, [44.93, 10.12], P['San Secondo']], [[44.823, 10.19], P.Fontevivo, [44.93, 10.12]], [P.Parma, [44.75, 10.215], P.Fornovo]], wide: 2, bend: 5, trees: .7, from: [44.80, 10.352], to: [44.872, 10.035], villages: [P.Fontevivo, [44.823, 10.19], [44.93, 10.12], [44.75, 10.215]],
    marks: [['Via Emilia', 44.813, 10.27]], rivers: [['Taro', 44.85, 10.235], ['Stirone', 44.895, 10.085], ['Taro', 44.77, 10.175]],
  },
  fornovo: { // the Taro from Fornovo down to Medesano, 6 July 1495
    at: [44.722, 10.14], R: 12.5, wide: 2.2, bend: 4, trees: .68, from: [44.74, 10.174], to: [44.69, 10.10], villages: [[44.753, 10.212], [44.708, 10.145], [44.757, 10.14], [44.725, 10.108]],
    march: [[44.675, 10.085], [44.69, 10.093], [44.702, 10.082], [44.735, 10.112], [44.751, 10.128], [44.795, 10.115]],
    get roads() { return [this.march, [[44.70, 10.105], [44.708, 10.145], [44.74, 10.174], [44.753, 10.212], [44.77, 10.25]], [[44.74, 10.174], [44.751, 10.128]], [[44.708, 10.145], [44.735, 10.112]]]; },
    marks: [], rivers: [['Taro', 44.742, 10.146], ['Taro', 44.713, 10.111]],
  },
  rossi: { // the Rossi castles, from the Po to the first hills
    at: [44.83, 10.25], R: 28, wide: 1.5, bend: 5, trees: .7, from: [44.92, 10.227], to: [44.801, 10.328], villages: [[44.655, 10.274], [44.684, 10.237], [45.009, 10.22], [44.81, 10.177], [44.697, 10.353], [44.882, 10.173]],
    roads: [EMILIA, [[44.801, 10.328], [44.697, 10.353]], [[44.801, 10.328], [44.684, 10.237], [44.655, 10.274]], [[44.801, 10.328], [44.92, 10.227], [45.009, 10.22]], [[44.92, 10.227], [44.882, 10.173], [44.81, 10.177], [44.75, 10.18], [44.684, 10.237]]],
    marks: [], rivers: [['Po', 45.02, 10.17], ['Taro', 44.85, 10.23], ['Parma', 44.73, 10.335]],
  },
  terzi: { // from the Pallavicino hills to the Enza
    at: [44.77, 10.21], R: 36, wide: 1.3, bend: 5, trees: .7, from: [44.801, 10.328], to: [44.684, 10.237], villages: [[44.828, 9.963], [44.74, 10.47], [44.622, 10.402], [44.93, 10.376], [44.752, 10.352], [44.92, 10.227], [44.829, 10.193], [44.693, 10.423]],
    roads: [EMILIA, [[44.801, 10.328], [44.93, 10.376]], [[44.801, 10.328], [44.684, 10.237]], [[44.801, 10.328], [44.752, 10.352], [44.693, 10.423], [44.622, 10.402]], [[44.801, 10.328], [44.92, 10.227], [44.86, 10.05]], [[44.86, 10.05], [44.828, 9.963], [44.75, 10.05], [44.684, 10.237]]],
    marks: [], rivers: [['Taro', 44.86, 10.235], ['Parma', 44.72, 10.34], ['Enza', 44.66, 10.41], ['Stirone', 44.87, 10.03]],
  },
  siege: { // Parma and Vittoria, 28 metres to a tile, south to the lower right; the villages stand closer than they do
    cells: [[84, 52], [87, 133], [21, 74], [80, 9], [32, 128], [138, 104]], roads: [[[80, -2], [80, 118], [77, 162]], [[80, 118], [87, 133], [108, 124], [138, 104]], [[58, 51], [44, 60], [21, 74], [-2, 80]], [[79, 124], [54, 122], [32, 128]], [[100, 47], [118, 44], [162, 40]], [[80, 104], [108, 110], [138, 104]]],
    flow: [{ w: 2.2, p: [[162, 40], [140, 47], [118, 51], [113, 53], [104, 56], [95, 59], [88, 60.5], [80, 61.5], [70, 63], [60, 64], [48, 66], [30, 69], [12, 60], [-2, 58]] }, { w: 1.7, p: [[162, 78], [146, 72], [128, 62], [113, 53]] }], wide: 1, bend: 3, trees: .7,
    marks: [], rivers: [['Parma', 52, 66], ['Baganza', 134, 66], ['Ghiaia', 71, 57.5]],
  },
};
// a view with its own cells is already laid out in tiles
export const toGrid = (v, n) => ([lat, lon]) => { if (v.cells) return [lat, lon]; const e = (lon - v.at[1]) * 78.9, s = (v.at[0] - lat) * 111.2; return [n / 2 * (1 + (e + s) / v.R), n / 2 * (1 + (s - e) / v.R)]; };
// nearest point of a line: distance, and how far along it
export function along(pts, x, y) {
  let d2 = 1e9, at = 0, run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], bx = pts[i][0] - ax, by = pts[i][1] - ay, l2 = bx * bx + by * by || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l2)), dx = ax + bx * t - x, dy = ay + by * t - y, q = dx * dx + dy * dy, l = Math.sqrt(l2);
    if (q < d2) { d2 = q; at = run + l * t; } run += l;
  }
  return [Math.sqrt(d2), at];
}
