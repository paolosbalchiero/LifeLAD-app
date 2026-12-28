// Arco delle ore di luce (Pol, 24/12, come il quadrante Solare dell'Apple Watch): alba, tramonto e altezza del sole
// calcolati qui con le formule della NOAA (precisione di un paio di minuti), senza rete.
const RAD = Math.PI / 180;
export const MILANO = { lat: 45.4642, lon: 9.19 };

const solar = ms => {
  const d = new Date(ms);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const doy = Math.floor((ms - start) / 864e5) + 1;
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
  const g = (2 * Math.PI / 365) * (doy - 1 + (hour - 12) / 24);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return { eqtime, decl };
};

// Altezza del sole sull'orizzonte, in gradi.
export const sunElevation = (ms, { lat, lon } = MILANO) => {
  const { eqtime, decl } = solar(ms);
  const d = new Date(ms);
  const tst = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + eqtime + 4 * lon;
  const ha = (tst / 4 - 180) * RAD;
  const cz = Math.sin(lat * RAD) * Math.sin(decl) + Math.cos(lat * RAD) * Math.cos(decl) * Math.cos(ha);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cz))) / RAD;
};

// Alba e tramonto del giorno di calendario (YYYY-MM-DD), in ms. null se il sole non sorge o non tramonta.
export const sunTimes = (day, { lat, lon } = MILANO) => {
  const [y, m, dd] = day.split('-').map(Number);
  const noon = Date.UTC(y, m - 1, dd, 12);
  const { eqtime, decl } = solar(noon);
  const c = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl);
  if (c < -1 || c > 1) return null;
  const ha = Math.acos(c) / RAD;
  const mid = Date.UTC(y, m - 1, dd);
  return { rise: mid + Math.round((720 - 4 * (lon + ha) - eqtime) * 60000), set: mid + Math.round((720 - 4 * (lon - ha) - eqtime) * 60000) };
};

// Colore del cielo secondo l'altezza del sole (Pol, 27/12, come il quadrante Solare): notte, crepuscoli, arancio
// all'orizzonte, lilla, azzurro. Mai nero, e giorno molto più chiaro della notte anche nel tema scuro (Pol, 28/12). Le soglie sotto l'orizzonte sono i crepuscoli: -6 civile, -12 nautico, -18 astronomico.
export const SKY = [[-18, [42, 58, 130]], [-12, [52, 72, 152]], [-6, [78, 102, 188]], [-2, [166, 130, 190]], [0, [255, 178, 104]], [3, [255, 208, 150]], [8, [206, 194, 240]], [14, [150, 190, 252]], [30, [128, 176, 252]]];
export const skyColor = el => {
  const j = SKY.findIndex(([e]) => el <= e);
  if (j <= 0) return `rgb(${SKY[j === 0 ? 0 : SKY.length - 1][1].join(' ')})`;
  const [a, ca] = SKY[j - 1], [b, cb] = SKY[j], f = (el - a) / (b - a);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * f)).join(' ')})`;
};
