import { CONTACTS } from './contacts.js';
import { addDays, weekStart, weekEnd } from './dates.js';
import { level } from './xp.js';

export const flattenLog = logDocs => {
  const out = [];
  for (const [day, doc] of Object.entries(logDocs)) {
    for (const entry of doc?.entries ?? []) out.push({ ...entry, day });
  }
  return out.sort((a, b) => b.t - a.t);
};

export const isActiveEntry = e => e.kind === 'mission' || (e.kind === 'time' && e.mins >= 15);

export const activeDays = entries => [...new Set(entries.filter(isActiveEntry).map(e => e.day))].sort();

export const currentStreak = (days, today) => {
  const set = new Set(days);
  let count = 0;
  let day = set.has(today) ? today : addDays(today, -1);
  while (set.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
};

export const bestStreak = days => {
  let best = 0, current = 0, previous = null;
  for (const day of [...days].sort()) {
    current = previous && addDays(previous, 1) === day ? current + 1 : 1;
    best = Math.max(best, current);
    previous = day;
  }
  return best;
};

const zeroByContact = () => Object.fromEntries(CONTACTS.map(c => [c, 0]));

export const progress = (logDocs, today, spendDocs = {}) => {
  const entries = flattenLog(logDocs);
  const start = weekStart(today), end = weekEnd(today);
  const byContact = zeroByContact(), week = zeroByContact(), minutes = zeroByContact();
  let total = 0, todayXp = 0, weekTotal = 0;
  for (const e of entries) {
    const xp = e.xp || 0;
    total += xp;
    if (e.contact in byContact) byContact[e.contact] += xp;
    if (e.day === today) todayXp += xp;
    if (e.day >= start && e.day <= end) {
      weekTotal += xp;
      if (e.contact in week) week[e.contact] += xp;
    }
    if (e.kind === 'time' && e.contact in minutes) minutes[e.contact] += e.mins || 0;
  }
  const days = activeDays(entries);
  const spent = Object.values(spendDocs).reduce((s, x) => s + (Number(x.cost) || 0), 0);
  return {
    total,
    today: todayXp,
    week: { start, end, total: weekTotal, byContact: week },
    contacts: Object.fromEntries(CONTACTS.map(c => [c, { xp: byContact[c], minutes: minutes[c], ...level(byContact[c]) }])),
    activeDays: days,
    streak: currentStreak(days, today),
    bestStreak: bestStreak(days),
    spent,
    credits: total - spent
  };
};
