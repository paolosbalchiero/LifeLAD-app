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
