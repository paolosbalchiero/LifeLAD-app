import test from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes, sunElevation, skyColor } from '../core/sun.js';

// Valori di riferimento presi da Open-Meteo (24/12/2026) per il centro di Milano; tolleranza 3 minuti.
const near = (ms, iso) => assert.ok(Math.abs(ms - Date.parse(iso)) <= 3 * 60000, `${new Date(ms).toISOString()} vs ${iso}`);

test('alba e tramonto a Milano, inverno ed estate', () => {
  const w = sunTimes('2026-12-24');
  near(w.rise, '2026-12-24T07:01:00Z');
  near(w.set, '2026-12-24T15:44:00Z');
  const s = sunTimes('2026-06-21');
  near(s.rise, '2026-06-21T03:34:00Z');
  near(s.set, '2026-06-21T19:15:00Z');
});

test("altezza del sole: sotto l'orizzonte di notte, sopra a mezzogiorno, più alta d'estate", () => {
  assert.ok(sunElevation(Date.parse('2026-12-24T23:00:00Z')) < -30);
  const winter = sunElevation(Date.parse('2026-12-24T11:20:00Z'));
  const summer = sunElevation(Date.parse('2026-06-21T11:20:00Z'));
  assert.ok(winter > 15 && winter < 25, String(winter));
  assert.ok(summer > 60 && summer < 72, String(summer));
  assert.ok(Math.abs(sunElevation(sunTimes('2026-12-24').rise)) < 1.5);
});

test('skyColor: night, orange horizon, blue day, and no jumps in between', () => {
  const rgb = e => skyColor(e).match(/\d+/g).map(Number);
  assert.deepEqual(rgb(-60), rgb(-18));
  assert.deepEqual(rgb(70), rgb(30));
  assert.ok(rgb(0)[0] > rgb(0)[2] && rgb(25)[2] > rgb(25)[0] && rgb(-10)[2] > rgb(-10)[0]);
  for (let e = -30; e < 60; e += 0.1) rgb(e).forEach((v, i) => assert.ok(v >= 0 && v <= 255 && Math.abs(v - rgb(e + 0.1)[i]) <= 8));
});
