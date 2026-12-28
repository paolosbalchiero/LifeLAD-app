// Schermata Agenda rifatta (docs/design.md, grill-me del 21/12, tavola 9 con Saltati e scaduti B).
// Selettore Agenda | Calendario. Solo disegno: le azioni le fa app.js.
import { PHASES, phaseOf, FAMILY, missionContact, estimate, closeXp, entryContact, bareTitle, COL_START, COL_END } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, HEX, tag, RB_CLOCK } from './today.js';
import { bodyLine, workoutRow, bodyIcon } from './trend.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const hm = ms => new Date(ms).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const weekday = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
const wdShort = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const cap = s => s.replace(/^\p{L}/u, c => c.toUpperCase());
const low = s => s.replace(/^\p{L}/u, c => c.toLowerCase());
const nextDay = d => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
export const dayName = (d, today) => d === today ? t('ag.today') : d === nextDay(today) ? t('ag.tomorrow') : cap(weekday(d));
const star = wanted => (id => wanted.has(id) ? `<span class="wst">${glyph.star}</span>` : '');

const evRow = (m, { time, done, xp }) => {
  const c = missionContact(m);
  return `<div class="arow ev${done ? ' evok' : ''} fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${time}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${done && !m.dropped ? `${glyph.check} ` : ''}${esc(bareTitle(m.title))}</b><span class="mono muted">${icon('evento', 'ic s12')} ${m.dropped ? t('sheet.dropped') : t('ag.fixed')}${!m.dropped && Number(m.mins) ? ` · ${m.mins} min` : ''}</span></span>${xp != null ? `<span class="mono ax">+${xp}</span>` : ''}</div>`;
};
const dueRow = (m, wanted) => {
  const c = missionContact(m);
  return `<div class="arow dl fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${t('ag.due')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${star(wanted)(m.id)}${esc(m.title)}</b><span class="mono muted">${estimate(m)} min · +${closeXp(m)} XP</span></span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};

// ---------- Agenda nuova (review del 24/12): una vista sola, giorni che scorrono ----------
// Si apre su oggi; sopra i giorni passati con quello che hai fatto (il Diario), sotto i prossimi con impegni, scadenze
// e missioni messe in quel giorno. In alto una striscia di 7 esagoni per saltare a un giorno.
const planRow = (m, { from, at }) => {
  const note = from ? t('ag.carried', { d: dm(from) }) : phaseOf(at) ? t(`ph.${at}`) : at;
  const c = missionContact(m);
  return `<div class="arow aplan fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${icon('evento', 'ic s12')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${esc(m.title)}</b>${note ? `<span class="mono muted">${esc(note)}</span>` : ''}</span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};
const lateRow2 = m => {
  const c = missionContact(m);
  return `<div class="arow alate2 fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at warn">${glyph.star}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(bareTitle(m.title))}</b><span class="mono warn">${m.type === 'evento' ? t('ag.missedOn', { d: dm(m.when.slice(0, 10)) }) : t('ag.overdueOn', { d: dm(m.due) })}</span></span></div>`;
};
const doneRow = (m, x) => {
  const c = missionContact(m);
  return `<div class="arow done fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${hm(x.t)}</span><span class="abar"></span><span class="ac"><b>${glyph.check} ${esc(m.title)}</b></span><span class="mono ax">+${x.xp}</span></div>`;
};

// Un giorno visto da Oggi (Pol, 25/12): le cose di quel giorno, con le stesse righe dell'Agenda. Accanto e sotto la data
// niente: Lad, giorno e barra stanno fermi da un giorno all'altro (Pol, 28/12). Nei giorni passati gli XP con l'esagono stanno
// accanto a Oggi e aprono il Diario.
const nOf = (k, n) => n ? t(n === 1 ? `dv.${k}One` : `dv.${k}N`, { n }) : '';
const daySummary = v => {
  if (v.rel >= 0) return '';
  const say = [`${v.xp} XP`, nOf('done', v.done)].filter(Boolean).join(' · ');
  return `<button class="dvsum" data-act="diaryDay" data-day="${v.day}" aria-label="${esc(say)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg><b>${v.xp}</b></button>`;
};
export const dayBody = (v, { missions, wanted }) => {
  const sec = (title, rows) => rows.length ? `<section class="thens"><div class="sech"><h3>${title}</h3></div>${rows.join('')}</section>` : '';
  const past = v.rel < 0;
  return `<div class="dview"><div class="dvtop">${daySummary(v)}<button class="dvnow" data-act="dayNow">${past ? '' : BACK}${t('ag.today')}${past ? glyph.chev : ''}</button></div>${past ? bodyLine(v.body) : ''}
    ${sec(t('dv.events'), v.events.map(e => evRow(missions[e.id], e)))}
    ${sec(t('dv.plan'), v.planned.map(x => planRow(missions[x.id], x)))}
    ${sec(t('dv.dues'), v.dues.map(id => dueRow(missions[id], wanted)))}
    ${sec(t('dv.done'), [...v.closed.map(x => doneRow(missions[x.id], x)), ...v.workouts.map(workoutRow)])}
    ${sec(t('dv.late'), v.late.map(id => lateRow2(missions[id])))}</div>`;
};
const BACK = `<span class="dvb">${glyph.chev}</span>`;

// ---------- Agenda: calendario a ore ed elenco (grill-me del 27/12/2026, docs/design.md) ----------
// In cima la settimana con le mini barre; sotto il calendario a ore (2 giorni con la giornata intera, oppure un giorno
// espanso con le ore alte) o l'elenco (diario per il passato, agenda per il futuro). I gesti li fa app.js.
const SPAN = COL_END - COL_START;
const pc = min => ((min - COL_START) / SPAN) * 100;
const pos = (s, e) => `top:${pc(s).toFixed(2)}%;height:${Math.max(0.35, pc(e) - pc(s)).toFixed(2)}%`;
const famC = c => `fam-${FAMILY[c] ?? 'making'}`;
const MONTH = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', timeZone: 'UTC' });
const narrow = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'narrow', timeZone: 'UTC' });
const dayN = d => Number(d.slice(8, 10));
const shiftDay = (d, k) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const mondayOf = d => shiftDay(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));

// La mini barra del giorno (come la barra di Oggi, da sinistra a destra): sonno a righe, impegni pieni,
// sotto le cose fatte e il timer, le programmate solo col bordo; la linea rossa è adesso.
export const miniBar = d => {
  if (!d) return '<span class="akm"></span>';
  const seg = (x, cls) => `<i class="${cls}" style="left:${pc(x.s).toFixed(2)}%;width:${Math.max(1.6, pc(x.e) - pc(x.s)).toFixed(2)}%"></i>`;
  return `<span class="akm">${d.blocks.filter(b => b.k === 'sleep').map(b => seg(b, `akmz${b.pred ? ' akmq' : ''}`)).join('')}${d.lanes.L.map(x => seg(x, `akme ${famC(x.c)}${x.miss ? ' akmx' : ''}`)).join('')}${d.lanes.R.map(x => x.k === 'pin' ? `<i class="akmi ${famC(x.c)}" style="left:${pc(x.e).toFixed(2)}%"></i>` : seg(x, `${x.k === 'plan' ? 'akmp' : 'akmd'} ${famC(x.c)}`)).join('')}${d.now != null ? `<i class="akmn" style="left:${pc(d.now).toFixed(2)}%"></i>` : ''}</span>`;
};

const LIST = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const COLS = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4.5" width="7" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="13" y="4.5" width="7" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';

// Testata: mese (apre il mese), interruttore elenco/calendario, la settimana che scorre a settimane.
export const agendaHead = (c, sel, mode, month = null) => {
  const by = new Map(c.days.map(d => [d.day, d]));
  const first = mondayOf(c.from), last = shiftDay(mondayOf(c.to), 6), cells = [];
  for (let d = first; d <= last; d = shiftDay(d, 1)) {
    const x = by.get(d), mon = d === mondayOf(d);
    const wk = mon ? ` data-wk="${d}"` : '';
    cells.push(x ? `<button${wk} class="akwd${mon ? ' akwm' : ''}${x.rel === 0 ? ' akwt' : ''}${d === sel ? ' akws' : ''}${x.rel < 0 ? ' akwp' : ''}" data-act="agGo" data-day="${d}"><i class="mono">${esc(narrow(d))}</i><b>${dayN(d)}</b>${miniBar(x)}</button>`
      : `<span${wk} class="akwd akwo${mon ? ' akwm' : ''}" aria-hidden="true"></span>`);
  }
  const shown = month ? `${month}-15` : sel;
  return `<div class="akh" id="akH"><div class="akt"><button class="akmo" data-act="agMonth" aria-expanded="${!!month}"><span id="akMo">${esc(MONTH(shown))}</span> <em>${shown.slice(0, 4)}</em></button>
    <div class="aksw" role="group"><button data-act="agMode" data-v="list" aria-pressed="${mode === 'list'}" aria-label="${t('ac.list')}">${LIST}</button><button data-act="agMode" data-v="cal" aria-pressed="${mode !== 'list'}" aria-label="${t('ac.cal')}">${COLS}</button></div></div>
    ${month ? agMonthGrid(c, month, sel) : `<div class="akw" id="akW"><div class="akwr">${cells.join('')}</div></div>`}</div>`;
};

// Una colonna del calendario: data, riga "tutto il giorno" (scadenze e programmate senza momento), le ore.
const ALL = 2;
const block = (x, side, missions) => {
  const m = x.id ? missions[x.id] : null, dur = x.e - x.s;
  const span = side === 'L' ? 58 : 42, at = side === 'L' ? 0 : 58, w = span / x.ln;
  const where = `${pos(x.s, x.e)};left:calc(${(at + x.li * w).toFixed(2)}% + 1px);width:calc(${w.toFixed(2)}% - 2px)`;
  const size = dur < 20 ? ' akbs akbxs' : dur < 45 ? ' akbs' : '';
  const name = m ? title(m) : x.k === 'workout' ? esc(t(`tr.k.${x.w?.k}`)) : esc(String(x.label || '').replace(/ · \d+ min$/, ''));
  const open = m ? ` data-act="open" data-id="${esc(m.id)}"` : '';
  if (side === 'L') return `<button class="akb ${famC(x.c)}${x.miss ? ' akbx' : x.out ? '' : ' akbd'}${size}"${open} style="${where}"><span class="akbt">${name}</span><span class="akbh mono">${clk(x.s)}–${clk(x.e)}</span></button>`;
  // Lo spillo: la linea sta all'ora della chiusura, il nome sopra se c'è posto.
  if (x.k === 'pin') return `<button class="akpin ${famC(x.c)}"${open} data-e="${esc(x.entry)}" data-eday="${x.eday}" data-fix="1" style="${where}" aria-label="${esc(`${clk(x.e)} ${m ? m.title : x.label}`)}"><span class="akbt">${name}</span><span class="akbh mono"></span></button>`;
  const kind = x.k === 'plan' ? ' akbp' : x.k === 'live' ? ' akbl' : ' akbr';
  const fix = x.k === 'time' && x.entry ? ` data-e="${esc(x.entry)}" data-eday="${x.eday}"${x.close ? ` data-close="${esc(x.close)}"` : ''} data-fix="1"` : '';
  const drag = x.k === 'plan' ? ' data-drag="1"' : '';
  return `<button class="akb${kind} ${famC(x.c)}${size}"${open}${fix}${drag} style="${where}"><span class="akbt">${x.k === 'plan' ? '' : x.k === 'time' && !x.close ? RB_CLOCK : glyph.check}${name}</span><span class="akbh mono">${x.k === 'plan' ? '' : x.xp ? `+${x.xp}` : clk(x.e)}</span></button>`;
};
const column = (d, missions) => {
  const tops = d.loose.map(x => ({ ...x, m: missions[x.id] })).filter(x => x.m);
  const chip = x => `<button class="akac ${famC(missionContact(x.m))}${x.k === 'plan' ? ' akap' : ''}${x.late ? ' agred' : ''}" data-act="open" data-id="${esc(x.m.id)}"${x.k === 'plan' && !x.late ? ' data-drag="1"' : ''}>${x.k === 'due' ? ICON.ring : ''}${title(x.m)}</button>`;
  const more = tops.length > ALL ? `<button class="akac akam" data-act="agListAt" data-day="${d.day}">+${tops.length - ALL + 1}</button>` : '';
  const shown = tops.length > ALL ? tops.slice(0, ALL - 1) : tops;
  return `<div class="akk${d.rel === 0 ? ' akkt' : d.rel < 0 ? ' akkp' : ''}" data-day="${d.day}"><button class="akkd" data-act="agExp" data-day="${d.day}"><b>${esc(cap(wdShort(d.day)))} ${dayN(d.day)}</b></button>
    <div class="akka">${shown.map(chip).join('')}${more}</div>
    <div class="akkb" data-act="agExp" data-day="${d.day}">${d.now != null ? `<i class="akpast" style="height:${pc(d.now).toFixed(2)}%"></i>` : ''}${d.blocks.filter(b => b.k === 'sleep').map(b => `<i class="akz${b.pred ? ' akzp' : ''}" style="${pos(b.s, b.e)}"></i>`).join('')}
    ${d.lanes.L.map(x => block(x, 'L', missions)).join('')}${d.lanes.R.map(x => block(x, 'R', missions)).join('')}${d.now != null ? `<button class="aknl" data-act="agNow" style="top:${pc(d.now).toFixed(2)}%" aria-label="${t('ag.today')}"></button>` : ''}</div></div>`;
};
export const agendaCal = (c, { missions, exp }) => {
  const hours = [];
  for (let m = COL_START; m <= COL_END; m += 60) hours.push(`<span class="${(m / 60) % 3 === 2 ? 'akh3' : 'akh1'}" style="top:${pc(m).toFixed(2)}%">${String(Math.floor(m / 60) % 24).padStart(2, '0')}${exp ? ':00' : ''}</span>`);
  return `<div class="akc${exp ? ' akx1' : ''}" id="akC"><div class="akhrs mono" aria-hidden="true"><div class="akhb">${hours.join('')}</div></div><div class="aksc" id="akSc"><div class="akcols">${c.days.map(d => column(d, missions)).join('')}</div></div></div>`;
};

// Il mese che si apre dal titolo: ogni giorno con la sua mini barra; un tocco e si torna lì.
const monthShift = (m, k) => { const d = new Date(`${m}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 7); };
const agMonthGrid = (c, month, sel) => {
  const by = new Map(c.days.map(d => [d.day, d]));
  const first = new Date(`${month}-01T12:00:00Z`), lead = (first.getUTCDay() + 6) % 7, len = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const names = Array.from({ length: 7 }, (_, i) => narrow(`2026-12-${21 + i}`));
  const cell = i => {
    const day = `${month}-${String(i).padStart(2, '0')}`, d = by.get(day);
    if (!d) return `<span class="agmd off mono">${i}</span>`;
    return `<button class="agmd${day === sel ? ' sel' : ''}${d.rel === 0 ? ' today' : ''}${d.rel < 0 ? ' akwp' : ''}" data-act="agJump" data-day="${day}"><b>${i}</b>${miniBar(d)}</button>`;
  };
  const prev = monthShift(month, -1), next = monthShift(month, 1);
  return `<div class="agmonth"><div class="agmnav"><button data-act="agMonthGo" data-m="${prev}"${prev < c.from.slice(0, 7) ? ' disabled' : ''} aria-label="${t('ag.prev')}">${glyph.back}</button><button data-act="agMonthGo" data-m="${next}"${next > c.to.slice(0, 7) ? ' disabled' : ''} aria-label="${t('ag.nextW')}" class="fwd">${glyph.back}</button></div>
    <div class="agmg">${names.map(n => `<span class="mono">${esc(n)}</span>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length: len }, (_, i) => cell(i + 1)).join('')}</div></div>`;
};

const ICON = {
  ring: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  hex: `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`,
  moon: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor"/></svg>'
};
const clk = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const fam = c => `fam-${FAMILY[c] ?? 'making'}`;
const title = m => esc(m.short || bareTitle(m.title));
// Una riga del giorno: ora, segno, titolo, a destra XP o fine. Le missioni si toccano (scheda) e si trascinano.
const row = (r, missions) => {
  const m = r.id ? missions[r.id] : null;
  if (r.k === 'wake' || r.k === 'bed') return `<li class="agr agz" data-act="det" data-k="nights" data-id="${r.day}"><span class="mono agt">${clk(r.min)}</span><span class="agi">${ICON.moon}</span><span class="agn">${t(`ac.${r.k}`)}${r.h != null ? ` · ${String(Math.round(r.h * 10) / 10).replace('.', lang() === 'it' ? ',' : '.')} h` : ''}</span><span></span></li>`;
  if (r.k === 'workout') return `<li class="agr did fam-cura"><span class="mono agt">${clk(r.min)}</span><span class="agi">${bodyIcon('train')}</span><span class="agn">${esc(t(`tr.k.${r.w.k}`).replace(/^\p{L}/u, c => c.toUpperCase()))}</span><span class="mono agx">${r.w.min}′</span></li>`;
  const ent = r.e ? ` data-e="${esc(r.e)}" data-eday="${r.eday}"` : '';
  if (r.k === 'time') return `<li class="agr did ${fam(r.c)}"${m ? ` data-act="open" data-id="${esc(r.id)}"` : ''}${ent}><span class="mono agt">${clk(r.min)}</span><span class="agi">${glyph.clock}</span><span class="agn">${esc(m ? m.short || bareTitle(m.title) : r.label)}</span><span class="mono agx">${r.mins}′</span></li>`;
  if (!m) return '';
  const c = missionContact(m);
  if (r.k === 'plan') return `<li class="agr fut ${fam(c)}" data-act="open" data-id="${esc(m.id)}" data-drag="1"><span class="mono agt agph">${esc(t(`ph.${r.at}`) === `ph.${r.at}` ? r.at : low(t(`ph.${r.at}`)))}</span><span class="agi">${ICON.hex}</span><span class="agn">${title(m)}</span><span class="mono agx">${r.due ? t('ac.due') : ''}</span></li>`;
  if (r.k === 'event') return `<li class="agr ${r.done ? 'did' : r.out ? 'fut agev' : r.miss ? 'miss' : 'fut agev'} ${fam(c)}" data-act="open" data-id="${esc(m.id)}"${ent}><span class="mono agt">${clk(r.min)}</span><span class="agi">${r.done && !m.dropped ? glyph.check : ''}</span><span class="agn">${title(m)}</span><span class="mono agx">${r.done ? (r.xp != null ? `+${r.xp}` : '') : clk(r.end)}</span></li>`;
  return `<li class="agr did ${fam(c)}" data-act="open" data-id="${esc(m.id)}"${ent}><span class="mono agt">${clk(r.min)}</span><span class="agi">${glyph.check}</span><span class="agn">${title(m)}</span><span class="mono agx">+${r.xp}</span></li>`;
};
const looseRow = (x, missions) => {
  const m = missions[x.id];
  if (!m) return '';
  return `<li class="agr agl${x.late ? ' agred' : ''} ${fam(missionContact(m))}" data-act="open" data-id="${esc(m.id)}"${x.late ? '' : ' data-drag="1"'}><span class="agi">${x.k === 'due' ? ICON.ring : ICON.hex}</span><span class="agn">${title(m)}</span><span class="mono agx">${x.k === 'due' ? t('ac.due') : x.from ? esc(t('ag.carried', { d: dm(x.from) })) : ''}</span></li>`;
};
export const agendaDay = (d, { missions }) => {
  const head = `<div class="agdh"><b>${esc(cap(weekday(d.day)))}</b>${d.rel === 0 ? `<span class="mono muted">${t('ag.today').toLowerCase()}</span>` : ''}${d.rel <= 0 ? `<span class="mono agxp">${d.xp} XP</span>` : ''}</div>`;
  const loose = d.loose.map(x => looseRow(x, missions)).join('');
  const list = d.rows.map(r => ({ min: r.min, h: row({ ...r, day: d.day }, missions) }));
  if (d.now != null) list.splice(list.filter(x => x.min <= d.now).length, 0, { h: `<li class="aknw" data-act="agNow"><span class="mono">${clk(d.now)}</span></li>` });
  const rows = list.map(x => x.h).join('');
  return `<section class="agday" data-day="${d.day}">${head}${d.rel <= 0 ? `${miniBar(d)}${bodyLine(d.body)}` : ''}${loose ? `<ol class="agrows agloose">${loose}</ol>` : ''}${rows ? `<ol class="agrows">${rows}</ol>` : ''}${!loose && !rows ? `<p class="mono muted agempty">—</p>` : ''}</section>`;
};
// L'elenco: un nastro unico dal primo giorno del registro ai prossimi due mesi; i giorni futuri vuoti di fila in una riga.
export const agendaList = (c, { missions }) => {
  const out = [];
  let empty = [];
  const flush = () => { if (empty.length) out.push(`<p class="akgap mono" data-day="${empty[0]}">${empty.length > 1 ? `${dm(empty[0])} – ${dm(empty.at(-1))}` : esc(cap(weekday(empty[0])))} · —</p>`); empty = []; };
  for (const d of c.days) {
    if (d.rel > 0 && !d.rows.length && !d.loose.length) { empty.push(d.day); continue; }
    flush();
    out.push(agendaDay(d, { missions }));
  }
  flush();
  return `<div class="akl" id="akL">${out.join('')}</div>`;
};

// Il + di un giorno: un piccolo menu, Scegli missione (cerca tra le aperte non bloccate, poi il momento) o Nuova missione.
export const agAddHtml = (day, list, q, mode) => `<div class="veil ask-veil" data-act="agAddShut"><div class="ask agadd" role="dialog" aria-modal="true" aria-labelledby="agaT" data-act="noop">
  <div class="row1"><b id="agaT">${esc(cap(weekday(day)))}</b><button class="x" data-act="agAddShut" aria-label="${t('close')}">${glyph.close}</button></div>
  ${mode === 'menu' ? `<div class="agmenu"><button class="go" data-act="agAddMode">${ICON.hex}<span>${t('ac.pick')}</span></button><button class="done" data-act="agAddNew" data-day="${day}">${glyph.plus}<span>${t('ac.new')}</span></button></div>`
    : `<label class="agq">${glyph.search}<input id="agQ" type="search" value="${esc(q)}" placeholder="${t('searchPh')}" autocomplete="off"></label>
  <ol class="agrows" id="agList">${agAddList(list)}</ol>`}</div></div>`;
export const agAddList = list => list.length ? list.map(m => `<li class="agr agl ${fam(missionContact(m))}" data-act="agAddPick" data-id="${esc(m.id)}"><span class="agi">${ICON.hex}</span><span class="agn">${title(m)}${m.story ? `<span class="mono muted"> · ${esc(m.story)}</span>` : ''}</span><span class="mono agx">${m.due ? dm(m.due) : ''}</span></li>`).join('') : `<p class="mono muted agempty">—</p>`;

// Sposta: Oggi, Domani, dopo il prossimo impegno, o un giorno a scelta.
// Sposta (disegno A scelto da Pol il 24/12): due settimane con quello che c'è già, poi la giornata come una barra di fasi.
// Orologio e calendario aprono i selettori di sistema. I segni li mette syncMove in app.js.
const WIDE = [2.4, 2, 1.5, 2, 2, 2, 1.5, 1.5, 2, 2.4], TICKS = ['mattina', 'pranzo', 'cena', 'notte'];
const CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
const CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.5h16M8.5 3.5v3.5M15.5 3.5v3.5"/></svg>';
export const moveHtml = (m, { days }) => {
  const mine = x => x !== m.id;
  const cell = d => {
    const ev = d.events.filter(x => !x.done && mine(x.id)).length, due = d.dues.filter(mine).length + d.planned.filter(x => mine(x.id)).length;
    const name = `${weekday(d.day)}${ev ? `, ${t(ev === 1 ? 'ag.eventsOne' : 'ag.eventsN', { n: ev })}` : ''}${due ? `, ${due}` : ''}`;
    return `<button class="mvd" data-act="mvDay" data-day="${d.day}" aria-label="${esc(name)}"><b>${Number(d.day.slice(8))}</b><span>${'<i class="e"></i>'.repeat(Math.min(3, ev))}${'<i></i>'.repeat(Math.min(3 - Math.min(3, ev), due))}</span></button>`;
  };
  return `<div class="veil ask-veil" data-act="moveShut"><div class="ask mvsheet fam-${FAMILY[missionContact(m)]}" role="dialog" aria-modal="true" aria-labelledby="mvT" data-act="noop">
    <div class="mvtop"><h2 id="mvT">${esc(bareTitle(m.title))}</h2><button class="x" data-act="moveShut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="mvgrid">${days.slice(0, 7).map(d => `<span class="mono" aria-hidden="true">${wdShort(d.day)}</span>`).join('')}${days.map(cell).join('')}</div>
    <div class="mvnow"><b class="mvname"></b><span class="mono mvat"></span>
      <label class="mvic" data-act="mvPick">${CAL}<input id="moveDay" type="date" min="${days[0].day}" aria-label="${t('ag.moveDay')}"></label>
      <label class="mvic" data-act="mvPick">${CLOCK}<input id="moveTime" type="time" aria-label="${t('ag.moveTime')}"></label></div>
    <div class="mvbar" data-nodrag>${PHASES.map((p, i) => `<button class="mvp" data-act="mvPhase" data-ph="${p.id}" style="flex:${WIDE[i]}" aria-label="${esc(t(`ph.${p.id}`))}">${TICKS.includes(p.id) ? `<span class="mono" aria-hidden="true">${low(t(`ph.${p.id}`))}</span>` : ''}</button>`).join('')}</div>
    <button class="go" data-act="moveGo"></button>
  </div></div>`;
};
