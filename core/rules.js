// Regole di LifeLAD (docs/regole.md, decise da Pol il 21/12/2026).
// I dati restano con gli id di dashbored fino al passaggio: qui si leggono con i nomi nuovi.

export const LAD_CONTACTS = ['studio', 'live', 'lavoro', 'soldi', 'salute', 'casa', 'making', 'persone'];

export const OLD_TO_LAD = {
  studio: 'studio', palco: 'live', agenzia: 'lavoro', banca: 'soldi',
  palestra: 'salute', safehouse: 'casa', officina: 'making', crew: 'persone'
};

export const FAMILY = {
  studio: 'musica', live: 'musica', making: 'making', lavoro: 'doveri',
  soldi: 'doveri', salute: 'cura', casa: 'cura', persone: 'persone'
};

const known = id => LAD_CONTACTS.includes(id) ? id : OLD_TO_LAD[id] ?? null;

// Voci del registro: uno a uno (§1).
export const entryContact = id => known(id);

// Missioni: le pratiche di Banca della storyline Lavoro vanno a Lavoro, quelle dell'EP a Studio (§1).
export const missionContact = m => {
  const c = known(m.contact);
  if (c === 'soldi' && m.story === 'Lavoro') return 'lavoro';
  if (c === 'soldi' && m.story === 'EP') return 'studio';
  return c;
};

// §2: peso da 1 a 3 al posto dei tipi; Evento a parte.
const TYPE_WEIGHT = { free: 1, secondaria: 2, storia: 3, evento: 'E' };
const MULT = { 1: 0.5, 2: 1, 3: 1.5, E: 1 };
const TYPICAL = { 1: 15, 2: 45, 3: 60, E: 60 };

export const weight = m => [1, 2, 3, 'E'].includes(m.weight) ? m.weight : TYPE_WEIGHT[m.type] ?? 2;

export const estimate = m => Number(m.mins) > 0 ? Number(m.mins) : TYPICAL[weight(m)];

// §3: xp = max(5, 10 × ceil(min(stima, 120) / 15) × moltiplicatore) × (boss ? 2 : 1)
export const closeXp = m => Math.max(5, 10 * Math.ceil(Math.min(estimate(m), 120) / 15) * MULT[weight(m)]) * (m.boss ? 2 : 1);

// §4: 5 XP ogni 15 minuti interi.
export const timerXp = minutes => minutes >= 15 ? Math.floor(minutes / 15) * 5 : 0;

// §5
export const START_XP = 10;
export const RUSH_XP = 20;
// Ramo chiuso (Pol, 26/12/2026): una missione-tappa si chiude da sola quando i suoi rami sono chiusi.
export const BRANCH_XP = 20;
// Contenitore finito (Pol, 28/12/2026): una main quest che è solo un contenitore (`main` e `tappa`) dà il 20% degli XP
// raccolti nelle sue missioni, arrotondato ai 5, da 40 a 200.
export const questXp = inside => Math.min(200, Math.max(40, Math.round((inside || 0) * 0.2 / 5) * 5));
export const RUSH_WINDOW_MIN = 45;

// §6: dal livello n al n+1 servono 100 · n XP.
export const ladLevel = xp => {
  let value = 1, rest = Math.max(0, xp || 0);
  while (rest >= 100 * value) {
    rest -= 100 * value;
    value += 1;
  }
  return { level: value, inLevel: rest, toNext: 100 * value };
};

// XP e livello di ogni contatto, su tutto il registro.
export const contactLevels = entries => {
  const xp = Object.fromEntries(LAD_CONTACTS.map(c => [c, 0]));
  for (const e of entries) {
    const c = entryContact(e.contact);
    if (c) xp[c] += e.xp || 0;
  }
  return Object.fromEntries(LAD_CONTACTS.map(c => [c, { xp: xp[c], ...ladLevel(xp[c]) }]));
};
