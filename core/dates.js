const pad = n => String(n).padStart(2, '0');

export const toDay = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const parseDay = day => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const addDays = (day, n) => {
  const date = parseDay(day);
  date.setUTCDate(date.getUTCDate() + n);
  return toDay(date);
};

export const weekStart = day => {
  const date = parseDay(day);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return toDay(date);
};

export const weekEnd = day => addDays(weekStart(day), 6);

export const gameDay = (ms, { timeZone = 'Europe/Rome', endHour = 5 } = {}) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return Number(parts.hour) < endHour ? addDays(day, -1) : day;
};

const romeParts = (ms, timeZone = 'Europe/Rome') => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
}).formatToParts(new Date(ms)).map(p => [p.type, p.value]));

export const calendarDay = (ms, timeZone) => {
  const p = romeParts(ms, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
};

export const minuteOfDay = (ms, timeZone) => {
  const p = romeParts(ms, timeZone);
  return Number(p.hour) * 60 + Number(p.minute);
};
