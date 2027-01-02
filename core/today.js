// La schermata Oggi: cosa fare adesso, la giornata proposta e le azioni (Inizia, Ferma, Fatta, passo).
// Solo funzioni: ricevono lo stato e restituiscono le scritture, che l'interfaccia passa allo store.
import { calendarDay, gameDay, minuteOfDay, addDays } from './dates.js';
import { isBlocked, isDone, isWaitStep, isWaiting, unlockAt, markRepeat } from './missions.js';
import { flattenLog, activeDays } from './progress.js';
import { wanted } from './wanted.js';
import { ladState } from './mood.js';
import { planDay, linker, RULES } from './planner.js';
import { closeXp, timerXp, estimate, contactLevels, missionContact, START_XP, RUSH_XP, RUSH_WINDOW_MIN, LAD_CONTACTS } from './rules.js';
import { comboXp, COMBO_WINDOW_MIN } from './xp.js';
import { offTrack } from './ontrack.js';
import { storyPickOf } from './follow.js';
import { rankNext, pickThen, reachable, mustDo, LEVEL } from './next.js';
import { isLater } from './phase.js';
import { openKids, tappaCloses, tappaXp } from './tree.js';
import { doneOf } from './done.js';
import { cooked } from './cook.js';

const MIN = 60000;
export const THEN_N = 3;

export const newId = (prefix, ms, rand = Math.random) =>
  prefix + ms.toString(36) + Array.from({ length: 5 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('');

const docOf = (state, coll, id) => state[coll]?.[id] ?? null;
const strip = ({ id, ...data }) => data;

const usable = (m, missions, day, nowMs) => m && !isDone(m, day) && !isBlocked(m, missions, nowMs) && !isWaiting(m) && !isLater(m, nowMs) && reachable(m, minuteOfDay(nowMs));

// Adesso: la missione col timer, poi quella appena toccata su questo dispositivo (pin), poi la coda scritta
// da Claude per oggi, poi la prima della gerarchia (core/next.js; senza, il primo blocco della giornata proposta).
export const pickNow = ({ missions, game = {}, day, nowMs, plan = [], pin = null, ranked = null }) => {
  const timer = game.timer;
  if (timer?.active && timer.missionId && missions[timer.missionId] && !isDone(missions[timer.missionId], day)) {
    return { id: timer.missionId, source: 'timer' };
  }
  if (pin?.day === day && missions[pin.id] && !isDone(missions[pin.id], day) && !isBlocked(missions[pin.id], missions, nowMs) && !isWaiting(missions[pin.id]) && !isLater(missions[pin.id], nowMs) && reachable(missions[pin.id], minuteOfDay(nowMs))) {
    return { id: pin.id, source: 'pin' };
  }
  const queue = game.queue?.day === day ? (game.queue.ids || []) : [];
  const q = queue.find(id => usable(missions[id], missions, day, nowMs));
  if (q) return { id: q, source: 'queue' };
  // Prima il dovuto, poi le pescate di oggi (scorri a destra), poi il resto della gerarchia.
  const picks = game.picks?.day === day ? game.picks.ids || [] : [];
  const p = !(ranked?.[0]?.level <= LEVEL.tomorrow) && picks.find(id => usable(missions[id], missions, day, nowMs));
  if (p) return { id: p, source: 'pick' };
  if (ranked) return ranked[0] ? { id: ranked[0].id, source: 'next', level: ranked[0].level, why: ranked[0].why } : null;
  const first = plan.filter(i => i.kind === 'main' && i.id).sort((a, b) => a.start - b.start)[0];
  return first ? { id: first.id, source: 'planner', start: first.start } : null;
};

// Quando comincia un impegno sulla linea del giorno di gioco, che finisce alle 5 (regole §7): prima delle 5 è ancora la
// sera prima, dopo mezzanotte. null se non è di quel giorno. Così a mezzanotte non sparisce niente (Pol, 25/12).
export const startOnLine = (m, day) => {
  if (m.type !== 'evento' || !m.when) return null;
  const date = m.when.slice(0, 10), min = Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16));
  if (date === day && min >= 300) return min;
  return date === addDays(day, 1) && min < 300 ? min + 1440 : null;
};

// La linea di un giorno: impegni con l'ora, tacche del fatto, notte; il timer e le scadenze vicine solo su oggi.
// `rel`: -1 giorno passato, 0 oggi, 1 futuro.
export const dayLineOf = ({ missions, log, days, game }, day, nowMs) => {
  const today = gameDay(nowMs), rel = day < today ? -1 : day > today ? 1 : 0;
  const lineMin = t => minuteOfDay(t) + (calendarDay(t) > day ? 1440 : 0);
  const timer = !rel && game?.timer?.active ? game.timer : null;
  const tomorrow = addDays(day, 1);
  const onLine = Object.values(missions).filter(m => !m.dropped && startOnLine(m, day) != null)
    .map(m => {
      const st = startOnLine(m, day), done = isDone(m, day);
      // Non ancora certo (Pol, 2/1/2027): invito senza risposta (`unsure`) o impegno bloccato, tratteggiato sulla barra. Col timer acceso è certo.
      const maybe = done || timer?.missionId === m.id ? null : isBlocked(m, missions, nowMs) ? 'blocked' : m.unsure ? 'unsure' : null;
      return { id: m.id, kind: 'event', start: st, end: st + (Number(m.mins) || 60), done, ...(maybe ? { maybe } : {}) };
    })
    .sort((a, b) => a.start - b.start);
  const hm = v => /^\d{1,2}:\d{2}$/.test(v || '') ? Number(v.split(':')[0]) * 60 + Number(v.split(':')[1]) : null;
  const night = days?.[day] || {}, wake = hm(night.wake);
  const done = doneOf({ missions, log }, day), nowMin = rel < 0 ? 29 * 60 : rel > 0 ? -1 : lineMin(nowMs);
  return {
    rel,
    events: onLine.filter(e => !e.done),
    passedEvents: onLine.filter(e => e.done),
    dues: rel ? [] : Object.values(missions).filter(m => m.type !== 'evento' && !m.repeat && !isDone(m, day) && (m.due === day || m.due === tomorrow))
      .sort((a, b) => a.due.localeCompare(b.due)).map(m => ({ id: m.id, due: m.due })),
    nowMin,
    // Oggi dinamica (grill-me del 24/12): sulla barra anche quello che hai fatto, il timer acceso e la notte.
    // Tempo certo: blocchi (`work`); solo l'ora della chiusura: spilli (`ticks`). Core in done.js (Pol, 27/12).
    work: done.blocks,
    // Un lavoro con l'ora messa da Pol: tratteggiato finché non passa, poi torna una missione normale.
    plans: rel < 0 ? [] : Object.values(missions).filter(m => m.type !== 'evento' && m.plan === day && hm(m.planAt) != null && !m.dropped && !isDone(m, day) && timer?.missionId !== m.id)
      .map(m => { const s = hm(m.planAt) + (hm(m.planAt) < 300 ? 1440 : 0); return { id: m.id, start: s, end: s + estimate(m) }; }).filter(x => x.end > nowMin),
    ticks: done.pins,
    timer: timer ? { start: lineMin(timer.start), id: timer.missionId || null } : null,
    night: wake != null ? { wake, bed: hm(night.bed) } : null
  };
};

export const buildToday = ({ missions, log, game: game0 = {}, places = {}, days = {}, nowMs, pin = null, rules = RULES }) => {
  const day = gameDay(nowMs);
  const planDayId = calendarDay(nowMs);
  // La missione della giornata (la prima pescata di una storyline seguita) sta in cima alle pescate.
  // Seguite tolte (26/12): vale la prima pescata di una storyline qualsiasi.
  const names = [...new Set(Object.values(missions).map(m => m.story).filter(Boolean))], star = storyPickOf({ missions, game: game0 }, names, day);
  const game = star ? { ...game0, picks: { ...game0.picks, ids: [star, ...game0.picks.ids.filter(id => id !== star)] } } : game0;
  const nowMin = minuteOfDay(nowMs);
  const entries = flattenLog(log);
  const w = wanted(missions, entries, day);
  const activeToday = activeDays(entries).includes(day);
  const timer = game.timer?.active ? game.timer : null;
  const home = Object.values(places).find(p => p.home && p.lat != null);
  const plan = planDay({
    missions, day: planDayId, nowMin, nowMs,
    wantedIds: w.missions,
    mainId: game.plan?.day === day ? game.plan.missionId || '' : '',
    timer: timer && timer.missionId ? { startMin: minuteOfDay(timer.start), missionId: timer.missionId } : null,
    places, home: home ? { lat: Number(home.lat), lon: Number(home.lon) } : null,
    hintsDone: game.hints?.day === day ? game.hints.done || [] : [],
    rules
  });
  // Ricercato (regole §10): impegni saltati e scadute senza data nuova.
  const off = offTrack({ missions, log, game }, day, nowMs);
  // Gerarchia di Adesso e Poi (grill-me del 24/12, core/next.js).
  const ranked = rankNext({
    missions, day, calDay: planDayId, nowMs, nowMin, offIds: off.missions,
    mainId: game.plan?.day === day ? game.plan.missionId || '' : '',
    followed: [],
    energy: Number(days[day]?.energy) || null,
    exclude: timer?.missionId ? [timer.missionId] : []
  });
  const now = pickNow({ missions, game, day, nowMs, plan, pin, ranked });
  if (now?.source === 'pick' && now.id === star) now.why = { kind: 'follow', story: missions[star].story };
  const queue = game.queue?.day === day
    ? (game.queue.ids || []).filter(id => id !== now?.id && usable(missions[id], missions, day, nowMs))
    : [];
  const events = Object.values(missions)
    .filter(m => m.type === 'evento' && m.when?.slice(0, 10) === planDayId && !isDone(m, day))
    .map(m => {
      const start = Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16));
      return { id: m.id, kind: 'event', start, end: start + (Number(m.mins) || 60) };
    });
  const nowBlock = plan.find(i => i.kind === 'main' && i.id === now?.id) ?? null;
  const items = [...plan.filter(i => i !== nowBlock), ...events]
    .sort((a, b) => a.start - b.start || (a.kind === 'main' ? -1 : 0));
  const openBy = Object.fromEntries(LAD_CONTACTS.map(c => [c, 0]));
  for (const m of Object.values(missions)) {
    const c = missionContact(m);
    if (c && !isDone(m, day)) openBy[c] += 1;
  }
  const levels = contactLevels(entries);
  // Oggi definitivo: niente orario inventato. Poi = coda di Claude, poi l'ordine del planner (con le agganciate), 3 righe.
  // Poi = coda di Claude, poi la gerarchia (agganciate ad Adesso solo per spareggiare), 3 righe.
  const then = pickThen({ ranked, missions, now, queue, places, rules });
  // Con almeno una pescata Claude mette solo il dovuto, il resto della giornata è quello che hai scelto tu.
  const picks = (game.picks?.day === day ? game.picks.ids || [] : [])
    .filter(id => missions[id] && !isDone(missions[id], day) && !missions[id].dropped && !isLater(missions[id], nowMs));
  const taken = [now?.id, ...picks];
  const must = !picks.length ? [] : [...queue.filter(id => !taken.includes(id)).map(id => ({ id, kind: 'queue', level: 0, why: { kind: 'queue' }, link: null })),
    ...mustDo({ ranked, missions, day, skip: [...taken, ...queue] }).map(r => ({ ...r, kind: 'main', link: null }))];
  const line = dayLineOf({ missions, log, days, game }, day, nowMs);
  return {
    day, planDayId, nowMin, now, nowBlock, queue, items, timer, then, must, picks, star, line, ranked,
    wanted: off, urgent: w, activeToday,
    lad: ladState({ activeToday, stars: off.stars }),
    contacts: LAD_CONTACTS.map(c => ({ id: c, ...levels[c], open: openBy[c] }))
  };
};

// Il prossimo impegno; se ne cominciano due insieme, il più lungo (la cena, non la cosa da dire a cena).
export const nextOnLine = line => line.events.filter(e => e.start >= line.nowMin).sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start))[0] || null;

// L'impegno di oggi già finito e non segnato: all'apertura l'app chiede "l'hai fatto?" invece di aspettare la stella
// (Pol, 25/12: "così almeno non devo ricordarmi io di andare a segnare le cose"). Il più recente per primo;
// `skip` sono quelli a cui hai già risposto "non adesso", che restano fuori posto (regole §10).
export const endedOnLine = (line, skip = []) => line.rel
  ? null
  : line.events.filter(e => e.end <= line.nowMin && !skip.includes(e.id)).sort((a, b) => b.end - a.end || b.start - a.start)[0] || null;

// ---------- azioni ----------

const appendLog = (state, day, added) => {
  const prev = docOf(state, 'log', day);
  return { coll: 'log', id: day, data: { ...(prev ? strip(prev) : {}), entries: [...(prev?.entries || []), ...added] } };
};

const timeEntry = (state, nowMs, rand) => {
  const tm = state.game?.timer;
  if (!tm?.active) return null;
  const mins = Math.floor((nowMs - tm.start) / MIN);
  if (mins < 1) return { mins, entry: null };
  const m = tm.missionId && state.missions[tm.missionId];
  const entry = { id: newId('e', nowMs, rand), t: nowMs, kind: 'time', contact: tm.contact, xp: timerXp(mins), mins, meta: !!tm.meta, label: `${m ? m.title : tm.contact} · ${mins} min` };
  if (tm.missionId) entry.missionId = tm.missionId;
  return { mins, entry };
};

const result = ({ writes, added = [], day, prevMissions = {}, prevTimer, docs, summary }) => ({
  writes,
  summary,
  undo: { day, ids: added.map(e => e.id), missions: prevMissions, timer: prevTimer, ...(docs?.length ? { docs } : {}) }
});

export const stopTimer = (state, nowMs, rand) => {
  const tm = state.game?.timer;
  if (!tm?.active) return null;
  const day = gameDay(nowMs);
  const te = timeEntry(state, nowMs, rand);
  const writes = [{ coll: 'game', id: 'timer', data: { active: false }, message: 'Timer fermato' }];
  const added = te.entry ? [te.entry] : [];
  if (added.length) writes.push({ ...appendLog(state, day, added), message: `Tempo: ${te.entry.label}` });
  return result({ writes, added, day, prevTimer: strip(tm), summary: { kind: 'time', mins: te.mins, xp: te.entry?.xp ?? 0 } });
};

// Quando è cominciato un impegno già in corso (Pol, 27/12): l'appuntamento di oggi non ancora chiuso, anche se va oltre la
// fine prevista, o un lavoro con l'ora messa da Pol finché dura. null se non è cominciato o il timer parte già da lì.
export const begunAt = (m, nowMs, timer = null) => {
  const day = gameDay(nowMs);
  if (!m || m.dropped || isDone(m, day)) return null;
  const now = minuteOfDay(nowMs) + (calendarDay(nowMs) > day ? 1440 : 0), plan = /^(\d{2}):(\d{2})$/.exec(m.plan === day ? m.planAt || '' : '');
  let s = startOnLine(m, day);
  if (s == null && m.type !== 'evento' && plan) { s = Number(plan[1]) * 60 + Number(plan[2]); if (s < 300) s += 1440; if (now >= s + estimate(m)) return null; }
  if (s == null || now <= s) return null;
  const ms = Math.floor(nowMs / MIN) * MIN - (now - s) * MIN;
  return timer?.active && timer.missionId === m.id && timer.start <= ms + MIN ? null : ms;
};

// `from`: il timer parte da prima (l'inizio dell'impegno). Un altro timer acceso si ferma lì, se era partito prima.
export const startTimer = (state, id, nowMs, rand, from = nowMs) => {
  const m = state.missions[id];
  const tm = state.game?.timer;
  if (!m || (tm?.active && tm.missionId === id && from >= tm.start)) return null;
  const day = gameDay(nowMs);
  const writes = [], added = [];
  if (tm?.active && tm.missionId !== id) {
    const te = timeEntry(state, tm.start < from ? from : nowMs, rand);
    if (te.entry) added.push(te.entry);
  }
  writes.push({ coll: 'game', id: 'timer', data: { active: true, contact: m.contact, missionId: id, meta: !!m.meta, start: from }, message: `Timer: ${m.title}` });
  if (added.length) writes.push({ ...appendLog(state, day, added), message: `Tempo: ${added[0].label}` });
  return result({ writes, added, day, prevTimer: tm ? strip(tm) : { active: false }, summary: { kind: 'start' } });
};

// Quando è cominciata una missione dopo un certo momento: timer acceso, tempo già segnato o primo passo. null se non si sa.
const startedAfter = (state, id, since, nowMs) => {
  const tm = state.game?.timer;
  const starts = flattenLog(state.log).filter(e => e.missionId === id && e.t < nowMs && (e.kind === 'time' || (e.kind === 'bonus' && e.tag === 'start')))
    .map(e => e.t - (e.kind === 'time' ? (e.mins || 0) * MIN : 0));
  if (tm?.active && tm.missionId === id) starts.push(tm.start);
  const after = starts.filter(t => t >= since && t <= nowMs);
  return after.length ? Math.min(...after) : null;
};

// Combo (regole §13): iniziata entro 30 minuti dalla chiusura precedente (Pol, 25/12), o chiusa entro 30 minuti se non si sa
// quando è cominciata, e legata a una delle missioni della serie.
export const comboPosition = (state, m, nowMs, rules) => {
  const closes = flattenLog(state.log).filter(e => e.kind === 'mission' && e.t < nowMs).sort((a, b) => b.t - a.t);
  if (!closes.length || closes[0].missionId === m.id) return 1;
  const last = closes[0].t;
  if (nowMs - last > COMBO_WINDOW_MIN * MIN) {
    const start = startedAfter(state, m.id, last, nowMs);
    if (start == null || start - last > COMBO_WINDOW_MIN * MIN) return 1;
  }
  const run = [closes[0]];
  for (let i = 1; i < closes.length && (run[run.length - 1].combo || 1) >= 2; i++) {
    run.push(closes[i]);
  }
  const { links } = linker({ rules, places: state.places || {} });
  const linked = run.some(e => {
    const prev = state.missions[e.missionId];
    return prev && rules.chain.order.some(k => k in links(prev, m));
  });
  return linked ? (closes[0].combo || 1) + 1 : 1;
};

// force: chiude anche se il prerequisito è aperto (l'hai fatta lo stesso); poi l'app chiede del prerequisito.
export const closeMission = (state, id, nowMs, { rand, rules = RULES, force = false, anyway = false } = {}) => {
  const { missions } = state;
  const m = missions[id];
  const day = gameDay(nowMs);
  if (!m || isDone(m, day)) return null;
  if (isBlocked(m, missions, nowMs) && !anyway && !(force && ((missions[m.prereqId] && missions[m.prereqId].status !== 'done') || openKids(missions, id).length))) return null;
  const writes = [], added = [], prevMissions = { [id]: strip(m) };
  const tm = state.game?.timer;
  let prevTimer;
  if (tm?.active && tm.missionId === id) {
    const te = timeEntry(state, nowMs, rand);
    if (te.entry) added.push(te.entry);
    prevTimer = strip(tm);
    writes.push({ coll: 'game', id: 'timer', data: { active: false }, message: 'Timer fermato' });
  }
  const xp = m.tappa ? tappaXp(missions, state.log, id, added) : closeXp(m);
  const entry = { id: newId('e', nowMs, rand), t: nowMs + 1, kind: 'mission', contact: m.contact, xp, missionId: id, meta: !!m.meta, label: m.title };
  const pos = comboPosition(state, m, nowMs, rules);
  if (pos >= 2) entry.combo = pos;
  added.push(entry);
  let bonus = 0;
  if (pos >= 2) {
    const c = comboXp(pos);
    added.push({ id: newId('e', nowMs + 2, rand), t: nowMs + 2, kind: 'bonus', tag: 'combo', missionId: id, contact: m.contact, xp: c, label: `Combo ${pos}: ${m.title}` });
    bonus += c;
  }
  const ua = unlockAt(m, missions);
  if (m.rush && ua && nowMs - ua <= RUSH_WINDOW_MIN * MIN) {
    added.push({ id: newId('e', nowMs + 3, rand), t: nowMs + 3, kind: 'bonus', tag: 'rush', missionId: id, contact: m.contact, xp: RUSH_XP, label: `Al volo: ${m.title}` });
    bonus += RUSH_XP;
  }
  // Appuntamento chiuso col timer acceso: vale il tempo del timer, dall'avvio alla chiusura, al posto di ora e durata
  // previste (Pol, 30/12; gli XP restano della stima). Chiuso prima che cominci, resta com'era.
  const evStart = prevTimer ? startOnLine(m, day) : null;
  const real = evStart == null ? 0 : Math.floor(nowMs / MIN) - Math.floor(prevTimer.start / MIN);
  const begun = real >= 5 && minuteOfDay(nowMs) + (calendarDay(nowMs) > day ? 1440 : 0) > evStart;
  const from = begun ? minuteOfDay(prevTimer.start) : 0, two = n => String(n).padStart(2, '0');
  const next = m.repeat ? markRepeat(strip(m), nowMs) : m.again ? { ...strip(m), lastRun: nowMs } : { ...strip(m), ...(begun ? { when: `${calendarDay(prevTimer.start)}T${two(Math.floor(from / 60))}:${two(from % 60)}`, mins: real } : {}), status: 'done', doneAt: nowMs };
  // Un piatto cucinato (core/cook.js): la dispensa scende e il pasto va nel giorno.
  const ck = cooked(state, m, nowMs);
  writes.push({ coll: 'missions', id, data: ck ? { ...next, cook: ck.cook } : next, message: `Chiusa: ${m.title}` }, ...(ck?.writes || []));
  if (Array.isArray(m.spawn)) {
    const lab = new Date(nowMs).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' });
    m.spawn.forEach((tp, k) => {
      if (!tp?.title) return;
      const sid = newId('m', nowMs + k, rand);
      prevMissions[sid] = null;
      writes.push({ coll: 'missions', id: sid, message: `Nuova: ${tp.title}`, data: {
        title: `${tp.title} · ${lab}`, contact: tp.contact || m.contact, type: tp.type || 'secondaria', energy: tp.energy || 1, mins: tp.mins || 15,
        ctx: tp.ctx || m.ctx || [], story: tp.story || m.story || '', steps: (tp.steps || []).map(s => ({ ...s, done: false })), notes: tp.notes || '',
        rush: !!tp.rush, spawn: tp.spawn || null, unlockTs: nowMs + (Number(tp.after) || 0) * MIN, spawnedBy: id,
        status: 'open', repeat: '', due: '', when: '', people: '', prereqId: '', prereqText: '', boss: false, meta: false, createdAt: nowMs + k
      } });
    });
  }
  if (m.cycle) {
    const cyc = Object.values(missions).filter(x => x.cycle === m.cycle);
    if (cyc.every(x => x.id === id || x.status === 'done')) {
      for (const x of cyc) {
        if (x.id !== id) prevMissions[x.id] = strip(x);
        const base = x.id === id ? next : strip(x);
        writes.push({ coll: 'missions', id: x.id, data: { ...base, status: 'open', doneAt: null }, message: `Riaperta: ${x.title}` });
      }
    }
  }
  // Ramo finito: le tappe sopra si chiudono da sole (solo alla chiusura vera, non per le ripetibili).
  if (!m.repeat && !m.again) {
    const tc = tappaCloses(missions, [id], nowMs, ms => newId('e', ms, rand), state.log, added);
    writes.push(...tc.writes); added.push(...tc.added); Object.assign(prevMissions, tc.prev);
    bonus += tc.added.reduce((s, e) => s + e.xp, 0);
  }
  writes.push({ ...appendLog(state, day, added), message: `Chiusa: ${m.title} +${xp + bonus} XP` });
  return result({ writes, added, day, prevMissions, prevTimer, docs: ck?.docs, summary: { kind: 'close', xp: xp + bonus + (added[0].kind === 'time' ? added[0].xp : 0), close: xp, combo: pos >= 2 ? pos : 0, contact: missionContact(m) } });
};

export const toggleStep = (state, id, index, nowMs, rand) => {
  const m = state.missions[id];
  const steps = (m?.steps || []).map(s => ({ ...s }));
  if (!steps[index]) return null;
  const day = gameDay(nowMs);
  steps[index].done = !steps[index].done;
  if (steps[index].done) steps[index].doneAt = nowMs;
  const writes = [{ coll: 'missions', id, data: { ...strip(m), steps }, message: `${steps[index].done ? 'Passo fatto' : 'Passo riaperto'}: ${steps[index].t}` }];
  const added = [];
  if (steps[index].done && !isWaitStep(steps[index])) {
    const started = (docOf(state, 'log', day)?.entries || []).some(e => e.kind === 'bonus' && e.tag === 'start' && e.missionId === id);
    if (!started) added.push({ id: newId('e', nowMs, rand), t: nowMs, kind: 'bonus', tag: 'start', missionId: id, contact: m.contact, xp: START_XP, label: `Partito: ${m.title}` });
  }
  if (added.length) writes.push({ ...appendLog(state, day, added), message: `Partito: ${m.title}` });
  return result({ writes, added, day, prevMissions: { [id]: strip(m) }, summary: { kind: 'step', xp: added.length ? START_XP : 0 } });
};

// Annulla: rimette le missioni com'erano, toglie dal registro solo le voci aggiunte, ripristina il timer.
export const undoWrites = (state, undoIn) => {
  let undo = undoIn;
  const writes = [];
  for (const [id, data] of Object.entries(undo.missions || {})) {
    writes.push(data ? { coll: 'missions', id, op: 'set', data, message: `Annullato: ${data.title}` } : { coll: 'missions', id, op: 'delete', message: 'Annullata missione nuova' });
  }
  if (undo.ids?.length && undo.restore?.entries?.length && undo.restore.day === undo.day) {
    // Stessa giornata: togli le voci aggiunte e rimetti quelle di prima in una sola scrittura.
    const doc = docOf(state, 'log', undo.day);
    const entries = [...(doc?.entries || []).filter(e => !undo.ids.includes(e.id)), ...undo.restore.entries].sort((a, b) => a.t - b.t);
    writes.push({ coll: 'log', id: undo.day, op: 'set', data: { ...(doc ? strip(doc) : {}), entries }, message: 'Ripristinato nel registro' });
    undo = { ...undo, ids: [], restore: null };
  }
  for (const { coll, id, data } of undo.docs || []) {
    writes.push(data ? { coll, id, op: 'set', data, message: `Annullato: ${coll}/${id}` } : { coll, id, op: 'delete', message: `Annullato: ${coll}/${id}` });
  }
  for (const [id, data] of Object.entries(undo.days || {})) {
    writes.push(data ? { coll: 'days', id, op: 'set', data, message: `Annullato: ${id}` } : { coll: 'days', id, op: 'delete', message: `Annullato: ${id}` });
  }
  if (undo.ids?.length) {
    const doc = docOf(state, 'log', undo.day);
    if (doc) {
      const entries = (doc.entries || []).filter(e => !undo.ids.includes(e.id));
      writes.push(entries.length
        ? { coll: 'log', id: undo.day, op: 'set', data: { ...strip(doc), entries }, message: 'Annullato nel registro' }
        : { coll: 'log', id: undo.day, op: 'delete', message: 'Annullato nel registro' });
    }
  }
  if (undo.restore?.entries?.length) {
    const doc = docOf(state, 'log', undo.restore.day);
    const entries = [...(doc?.entries || []), ...undo.restore.entries].sort((a, b) => a.t - b.t);
    writes.push({ coll: 'log', id: undo.restore.day, op: 'set', data: { ...(doc ? strip(doc) : {}), entries }, message: 'Ripristinato nel registro' });
  }
  // Voci tolte in un altro giorno (la tappa si era chiusa un giorno diverso dalla missione riaperta).
  for (const r of undo.more || []) {
    const doc = docOf(state, 'log', r.day);
    writes.push({ coll: 'log', id: r.day, op: 'set', data: { ...(doc ? strip(doc) : {}), entries: [...(doc?.entries || []), ...r.entries].sort((a, b) => a.t - b.t) }, message: 'Ripristinato nel registro' });
  }
  if (undo.timer !== undefined && undo.timer !== null) writes.push({ coll: 'game', id: 'timer', op: 'set', data: undo.timer, message: 'Timer ripristinato' });
  if (undo.game && 'queue' in undo.game) {
    writes.push(undo.game.queue ? { coll: 'game', id: 'queue', op: 'set', data: undo.game.queue, message: 'Coda ripristinata' } : { coll: 'game', id: 'queue', op: 'delete', message: 'Coda ripristinata' });
  }
  if (undo.game && 'picks' in undo.game) {
    writes.push(undo.game.picks ? { coll: 'game', id: 'picks', op: 'set', data: undo.game.picks, message: 'Oggi ripristinato' } : { coll: 'game', id: 'picks', op: 'delete', message: 'Oggi ripristinato' });
  }
  return writes;
};
