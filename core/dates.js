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
