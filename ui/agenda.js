// Schermata Agenda rifatta (docs/design.md, grill-me del 21/12, tavola 9 con Saltati e scaduti B).
// Selettore Agenda | Calendario. Solo disegno: le azioni le fa app.js.
import { PHASES, phaseOf, FAMILY, missionContact, estimate, closeXp, entryContact, bareTitle, COL_START, COL_END, weekTiles, pileItems } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, HEX, tag, skyDown } from './today.js';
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

// ---------- Agenda: settimana e pile (Pol, 28/12/2026, docs/design.md) ----------
// La settimana: la barra di Oggi in verticale, un giorno per colonna, solo icone. Toccando un giorno le colonne si allargano
// e le tessere diventano pile con ora e nome. I gesti li fa app.js, il passaggio agmorph.js.
const SPAN = COL_END - COL_START;
const pc = min => ((min - COL_START) / SPAN) * 100;
const famC = c => `fam-${FAMILY[c] ?? 'making'}`;
const narrow = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'narrow', timeZone: 'UTC' });
const dayN = d => Number(d.slice(8, 10));
const shiftDay = (d, k) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const mondayOf = d => shiftDay(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
export const monthTitle = m => cap(new Date(`${m}-15T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', timeZone: 'UTC' }));

// La mini barra del giorno (come la barra di Oggi, da sinistra a destra): sonno a righe, impegni pieni,
// sotto le cose fatte e il timer, le programmate solo col bordo; la linea rossa è adesso.
export const miniBar = d => {
  if (!d) return '<span class="akm"></span>';
  const seg = (x, cls) => `<i class="${cls}" style="left:${pc(x.s).toFixed(2)}%;width:${Math.max(1.6, pc(x.e) - pc(x.s)).toFixed(2)}%"></i>`;
  return `<span class="akm">${d.blocks.filter(b => b.k === 'sleep').map(b => seg(b, `akmz${b.pred ? ' akmq' : ''}`)).join('')}${d.lanes.L.map(x => seg(x, `akme ${famC(x.c)}${x.miss ? ' akmx' : ''}`)).join('')}${d.lanes.R.map(x => x.k === 'pin' ? `<i class="akmi ${famC(x.c)}" style="left:${pc(x.e).toFixed(2)}%"></i>` : seg(x, `${x.k === 'plan' ? 'akmp' : 'akmd'} ${famC(x.c)}`)).join('')}${d.now != null ? `<i class="akmn" style="left:${pc(d.now).toFixed(2)}%"></i>` : ''}</span>`;
};

const iconOf = (x, m) => x.k === 'workout' ? bodyIcon('train') : icon(m ? missionContact(m) : FAMILY[x.c] ? x.c : 'making');
const relOf = d => d.rel === 0 ? ' gvtoday' : d.rel < 0 ? ' gvpast' : '';

// Una tessera della settimana, all'ora giusta. Lo spillo è una linea col puntino.
const weekTile = (x, missions) => {
  const m = x.id ? missions[x.id] : null, dur = x.e - x.s;
  const fix = (x.k === 'pin' || (x.k === 'time' && x.entry)) && x.entry ? ` data-e="${esc(x.entry)}" data-eday="${x.eday}"${x.close ? ` data-close="${esc(x.close)}"` : ''} data-fix="1"` : '';
  const drag = x.k === 'plan' && m ? ` data-id="${esc(x.id)}" data-drag="1"` : '';
  if (x.k === 'pin') return `<i class="gvpin ${famC(x.c)}" data-key="${esc(x.key)}"${fix} style="top:${pc(x.e).toFixed(2)}%"></i>`;
  const from = x.inn ? 42 : 0, w = (100 - from) / x.ln;
  const kind = x.k === 'plan' ? ' gvplan' : x.live || x.k === 'live' ? ' gvlive' : x.miss ? ' gvmiss' : x.out ? '' : ' gvdone';
  return `<i class="gvt ${famC(x.c)}${kind}${x.inn ? ' gvinn' : ''}" data-key="${esc(x.key)}"${fix}${drag} style="top:calc(${pc(x.s).toFixed(2)}% + 1px);height:calc(${(pc(x.e) - pc(x.s)).toFixed(2)}% - 2px);left:calc(${(from + x.li * w).toFixed(1)}% + 3px);width:calc(${w.toFixed(1)}% - ${x.ln > 1 ? 4 : 6}px)">${dur >= 45 && x.ln < 3 ? iconOf(x, m) : ''}</i>`;
};
const weekCol = (d, sel, missions) => {
  const n = d.lanes.L.length, late = d.loose.some(x => x.late);
  const say = `${cap(weekday(d.day))}${n ? `, ${t(n === 1 ? 'ag.eventsOne' : 'ag.eventsN', { n })}` : ''}${d.loose.length ? `, ${t(d.loose.length === 1 ? 'ag.duesOne' : 'ag.duesN', { n: d.loose.length })}` : ''}`;
  return `<div class="gvcol${relOf(d)}${d.day === sel ? ' gvsel' : ''}" role="button" tabindex="0" data-act="agOpen" data-day="${d.day}" aria-label="${esc(say)}"><div class="gvdh"><span class="mono">${esc(narrow(d.day))}</span><b>${dayN(d.day)}</b>${d.loose.length ? `<i class="gvdot${late ? ' gvlate' : ''}"></i>` : ''}</div>
    <div class="gvtrk" data-box="${d.day}">${d.blocks.filter(b => b.k === 'sleep').map(b => `<i class="gvz${b.pred ? ' gvzp' : ''}" style="top:${pc(b.s).toFixed(2)}%;height:${(pc(b.e) - pc(b.s)).toFixed(2)}%"></i>`).join('')}${weekTiles(d).map(x => weekTile(x, missions)).join('')}${d.now != null ? `<i class="gvnow" style="top:${pc(d.now).toFixed(2)}%"></i>` : ''}</div></div>`;
};
export const agendaWeek = (c, sel, { missions }) => {
  const by = new Map(c.days.map(d => [d.day, d])), weeks = [];
  for (let w = mondayOf(c.from); w <= c.to; w = shiftDay(w, 7)) {
    weeks.push(`<div class="gvweek" data-wk="${w}">${Array.from({ length: 7 }, (_, i) => shiftDay(w, i)).map(d => by.has(d) ? weekCol(by.get(d), sel, missions) : '<div class="gvcol"></div>').join('')}</div>`);
  }
  const hours = Array.from({ length: 7 }, (_, i) => (6 + i * 3) * 60).map(m => `<span style="top:${pc(m).toFixed(2)}%">${m / 60}</span>`).join('');
  return `<div class="gv gvw" id="gv"><div class="gvax mono" aria-hidden="true">${hours}<i id="gvSky" style="background:${skyDown(sel, COL_START, COL_END)}"></i></div><div class="gvsc" id="gvSc">${weeks.join('')}</div></div>`;
};

// Una tessera della pila: icona, ora, XP; sotto il nome.
const pileTile = (x, missions) => {
  const m = x.id ? missions[x.id] : null;
  if (x.id && !m) return '';
  const name = m ? title(m) : x.k === 'workout' ? esc(cap(t(`tr.k.${x.w?.k}`))) : esc(String(x.label || '').replace(/ · \d+ min$/, ''));
  const open = m ? ` data-act="open" data-id="${esc(m.id)}"` : x.entry ? ` data-act="entryEdit" data-e="${esc(x.entry)}" data-day="${x.eday}"` : '';
  const fix = x.entry ? ` data-e="${esc(x.entry)}" data-eday="${x.eday}"` : '';
  if (x.loose) return `<button class="gvp ${famC(missionContact(m))}${x.k === 'plan' ? ' gvplan' : ''}${x.late ? ' gvover' : ''}" data-key="${esc(x.key)}"${open}${x.late ? '' : ' data-drag="1"'}><span class="gvr">${x.k === 'due' ? ICON.clock : ICON.hex}</span><b>${name}</b></button>`;
  const when = x.k === 'plan' && phaseOf(x.ph) ? low(t(`ph.${x.ph}`)) : clk(x.at);
  const done = !x.live && !x.out && !x.miss && x.k !== 'plan', gone = m?.dropped;
  const kind = x.k === 'plan' ? ' gvplan' : x.live ? ' gvfull' : x.miss ? ' gvmiss' : done ? ' gvdone' : '';
  const tall = x.k === 'pin' ? 0 : Math.min(150, 50 + (x.end - x.at) * .22);
  return `<button class="gvp ${famC(x.c)}${kind}" data-key="${esc(x.key)}"${open}${fix}${x.k === 'plan' ? ' data-drag="1"' : ''} style="min-height:${Math.round(tall)}px"><span class="gvr">${iconOf(x, m)}<span class="mono">${esc(when)}</span>${done && !gone && x.xp ? `<span class="mono gvxp">+${x.xp}</span>` : ''}</span><b>${name}</b></button>`;
};
const pileCol = (d, sel, missions) => {
  const { items, now } = pileItems(d), tiles = items.map(x => pileTile(x, missions));
  if (now != null) tiles.splice(now, 0, '<i class="gvline"></i>');
  const h = d.rel <= 0 ? d.body?.sleepH : null;
  const night = h ? `<button class="gvnight" data-act="det" data-k="nights" data-id="${d.day}" aria-label="${esc(`${t('ac.bed')} ${h} h`)}">${ICON.moon}<span class="mono">${String(Math.round(h * 10) / 10).replace('.', lang() === 'it' ? ',' : '.')} h</span></button>` : '';
  return `<section class="gvcol gvwide${relOf(d)}${d.day === sel ? ' gvsel' : ''}" data-day="${d.day}"><button class="gvdh" data-act="agClose" data-day="${d.day}"><span class="mono">${esc(wdShort(d.day))}</span><b>${dayN(d.day)}</b></button><div class="gvpile" data-box="${d.day}" data-day="${d.day}">${night}${tiles.join('')}</div></section>`;
};
export const agendaPiles = (c, sel, { missions }) => `<div class="gv" id="gv"><div class="gvsc gvps" id="gvSc">${c.days.map(d => pileCol(d, sel, missions)).join('')}</div></div>`;

// Il mese che si apre dal titolo: ogni giorno con la sua mini barra; un tocco e si torna lì.
const monthShift = (m, k) => { const d = new Date(`${m}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 7); };
export const agendaMonth = (c, month, sel) => {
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
  clock: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3.4 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
  ring: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  hex: `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`,
  moon: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="currentColor"/></svg>'
};
const clk = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const fam = c => `fam-${FAMILY[c] ?? 'making'}`;
const title = m => esc(m.short || bareTitle(m.title));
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
