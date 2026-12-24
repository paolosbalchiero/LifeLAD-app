// La scheda lasciata andare continua alla velocità del dito e da lì accelera fuori dallo schermo (Pol, 24/12).
// Spazio in px, velocità in px/ms. Il moto è s = v·t + a·t²/2, scritto come curva di Bézier per l'animazione CSS.
const ACCEL = 0.03, MIN_SPEED = 0.8, MAX_SPEED = 6, MIN_MS = 70;

export const fling = (distance, speed = 0) => {
  const d = Math.max(1, distance), v = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
  const ms = Math.max(MIN_MS, (Math.sqrt(v * v + 2 * ACCEL * d) - v) / ACCEL);
  const start = Math.min(1, v * ms / d); // pendenza iniziale: 1 = velocità costante, meno = accelera
  const n = x => Number(x.toFixed(3));
  return { ms: Math.round(ms), start, ease: `cubic-bezier(.333, ${n(start / 3)}, .667, ${n((1 + start) / 3)})` };
};

// Velocità del dito negli ultimi 80 ms: se si è fermato prima di mollare vale 0.
export const speedOf = (points, now) => {
  const last = points.filter(p => now - p.t <= 80);
  if (last.length < 2) return 0;
  const a = last[0], b = last.at(-1);
  return Math.max(0, (b.y - a.y) / Math.max(1, b.t - a.t));
};
