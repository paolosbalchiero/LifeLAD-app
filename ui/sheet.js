// Scheda missione (docs/design.md, tavola 5, alternativa D). Solo disegno: le azioni le fa app.js.
import { personChips } from './people.js';
import { gameDay, FAMILY, missionContact, estimate, closeXp, isWaitStep } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { hoursBadge, tagTo, esc, dm, HEX, tag, whenLabel, metaLine, linkWhy } from './today.js';
import { timerClock } from './today.js';

const linkify = text => esc(text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, '').slice(0, 40)}</a>`);
const hm = ms => new Date(ms).toLocaleTimeString(lang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });

const blockLine = (b, day) => {
  if (!b) return '';
  const text = b.kind === 'prereq' ? t('sheet.blockedPrereq', { v: b.title })
    : b.kind === 'time' ? t('sheet.blockedTime', { v: hm(b.at) })
    : t('sheet.blockedText', { v: b.text });
  return `<div class="lockline">${glyph.lock}<span>${esc(text)}</span>${b.kind === 'text' ? `<button class="unl" data-act="unlock">${t('sheet.unlock')}</button>` : b.kind === 'prereq' ? `<button class="unl" data-act="open" data-id="${esc(b.id)}">${t('sheet.open')}</button>` : ''}</div>`;
};

const nextStep = (m, v) => {
  const steps = m.steps || [];
  const i = v.current;
  if (v.done || i < 0) return '';
  const s = steps[i];
  const wait = isWaitStep(s);
  return `<div class="next">
    <button class="tick${wait ? ' wait' : ''}" data-act="step" data-id="${esc(m.id)}" data-i="${i}" aria-label="${wait ? t('waitArrived') : t('stepDone')}">${wait ? glyph.clock : ''}</button>
    <span class="ntx"><span class="mono">${wait ? t('waiting') : i === 0 ? t('firstStep') : t('nextStep', { n: i + 1, tot: steps.length })}</span><b>${esc(s.t)}</b></span>
  </div>`;
};

const buttons = (m, v, timer) => {
  if (v.done) return `<div class="btns"><span class="mono closed">${glyph.check}${t('sheet.closed')}</span><button class="done" data-act="reopen">${t('sheet.reopen')}</button></div>`;
  if (v.blocked?.kind === 'prereq') return `<div class="btns"><button class="done" data-act="close" data-id="${esc(m.id)}" data-force="1">${glyph.check}<span>${t('sheet.doneAnyway')}</span></button></div>`;
  if (v.blocked) return '';
  return `<div class="btns">${v.running
    ? `<button class="go" data-act="stop"><span class="mono clk" id="sheetClock">${timerClock(timer)}</span><span>${t('stop')}</span></button>`
    : `<button class="go" data-act="start" data-id="${esc(m.id)}">${glyph.play}<span>${t('start')}</span></button>`}
    <button class="done" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button></div>`;
};

const stepsList = (m, v) => {
  const steps = m.steps || [];
  if (!steps.length) return `<p class="mono muted">${t('sheet.noSteps')}</p>`;
  return `<ol class="ssteps">${steps.map((s, i) => {
    const w = isWaitStep(s);
    const cls = `${s.done ? 'd' : i === v.current ? 'n' : ''}${w ? ' wa' : ''}`;
    return `<li class="${cls}" data-act="step" data-id="${esc(m.id)}" data-i="${i}"><button class="sb" data-act="step" data-id="${esc(m.id)}" data-i="${i}" aria-label="${s.done ? t('sheet.stepUndo') : t('stepDone')}">${s.done ? glyph.check : w ? glyph.clock : i + 1}</button><span class="stt">${linkify(s.t)}</span><span class="mono sm">${w || !s.min ? '' : `${s.min}′`}</span></li>`;
  }).join('')}</ol>`;
};

const storyList = (missions, m, v) => `<div class="sech"><h3>${esc(v.story.name)}</h3><span class="mono muted">${t('sheet.ofN', { a: v.story.done, b: v.story.list.length })}</span></div>
  <button class="more addin" data-act="plusOpen" data-story="${esc(v.story.name)}" data-c="${esc(m.contact)}" data-label="${esc(t('plus.ctxStory', { v: v.story.name }))}">${glyph.plus}<span>${esc(t('plus.newIn', { v: v.story.name }))}</span></button>
  <ol class="story">${v.story.list.map(id => {
    const x = missions[id];
    const me = id === m.id;
    const side = me ? `<span class="mono">${t('sheet.thisOne')}</span>` : x.dropped ? `<span class="mono muted">${t('sheet.dropped')}</span>` : x.status === 'done' && x.doneAt ? `<span class="mono muted">${dm(gameDay(x.doneAt))}</span>` : x.when || x.due ? `<span class="mono muted">${dm(x.when || x.due)}</span>` : '<span></span>';
    return `<li class="${x.status === 'done' ? 'd' : me ? 'me' : ''} fam-${FAMILY[missionContact(x)]}"${me ? '' : ` data-act="open" data-id="${esc(id)}"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg><span>${esc(x.title)}</span>${side}</li>`;
  }).join('')}</ol>`;

const notesBlock = m => {
  const links = [...(m.links || []), ...(m.link ? [{ t: m.link, u: m.link }] : [])].filter(l => /^https?:\/\//.test(l.u || ''));
  if (!links.length && !m.notes) return '';
  return `<section class="blk"><div class="sech"><h3>${t('sheet.notes')}</h3></div>
    ${links.map(l => `<a class="link" href="${esc(l.u)}" target="_blank" rel="noopener"><span>${esc(l.t || l.u)}</span><span class="mono muted">↗</span></a>`).join('')}
    ${m.notes ? `<p class="note">${linkify(m.notes)}</p>` : ''}</section>`;
};

const contextBlock = (m, v, places, missions) => {
  const rows = [];
  const ppl = String(m.people || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean);
  if (ppl.length) rows.push([t('sheet.with'), personChips(ppl)]);
  // Il posto si tocca e apre la sua scheda (review del 24/12).
  const where = [...(m.ctx || []).map(k => `<button class="chip pchip" data-act="ctxList" data-k="${esc(k)}">${esc(t(`ctx.${k}`))}</button>`),
    ...(m.placeId && places[m.placeId] ? [`<button class="chip pchip" data-act="placeCard" data-id="${esc(m.placeId)}">${icon('casa', 'ic s13')}${esc(places[m.placeId].name)}</button>`] : m.place ? [`<a class="chip pchip" href="https://maps.apple.com/?q=${encodeURIComponent(m.place)}" target="_blank" rel="noopener">${esc(m.place)}</a>`] : []),
    // Dove: si sceglie o si cambia da qui (docs/design.md, "Mappa: Esplora e Mezzi").
    ...(v.done ? [] : [`<button class="chip pchip" data-act="edit" data-id="${esc(m.id)}" data-row="place" aria-label="${t('plus.r.place')}">${places[m.placeId] ? glyph.pen : glyph.pin}</button>`])];
  if (where.length) rows.push([t('sheet.where'), where.join('')]);
  if (v.story.name) rows.push([t('sheet.story'), `<button class="klink" data-act="storyToggle"><b>${esc(v.story.name)}</b> <span class="mono muted">${v.story.done}/${v.story.list.length}</span></button>`]);
  if (m.due) rows.push([t('sheet.due'), v.done ? dm(m.due) : `<button class="klink" data-act="move" data-id="${esc(m.id)}">${dm(m.due)}${m.due < v.day ? ` · <b class="late">${t('sheet.passed')}</b>` : ''}</button>`]);
  rows.push([t('sheet.energy'), `<button class="klink" data-act="edit" data-id="${esc(m.id)}">${t(`sheet.energyLv.${Number(m.energy) || 2}`)} · ${estimate(m)} min</button>`]);
  if (v.unlocks.length) rows.push([t('sheet.unlocks'), v.unlocks.map(id => `<button class="chip pchip" data-act="open" data-id="${esc(id)}">${esc(missions[id]?.short || missions[id]?.title || id)}</button>`).join('')]);
  return `<section class="blk"><div class="sech"><h3>${t('sheet.context')}</h3></div><dl class="kv">${rows.map(([a, b]) => `<dt class="mono">${a}</dt><dd>${b}</dd>`).join('')}</dl></section>`;
};

const linkedBlock = (missions, v) => !v.linked.length ? '' : `<section class="blk">
  <div class="sech"><h3>${t('sheet.also')}</h3></div>
  ${v.linked.map(o => {
    const x = missions[o.id];
    const c = missionContact(x);
    return `<button class="lrow fam-${FAMILY[c]}" data-act="open" data-id="${esc(o.id)}"><span class="lkbar"></span><span class="lc">${tag(c, 'tc')}<b>${esc(x.title)}</b><span class="mono muted">${esc(linkWhy(o.link))} · ${estimate(x)} min · +${o.xp} XP <span class="cb">+${o.combo} ${t('combo')}</span></span></span><span class="arrow">${glyph.back}</span></button>`;
  }).join('')}</section>`;

// Scheda rifatta (grill-me del 24/12, docs/design.md): tutta colorata della famiglia, a tutto schermo;
// testata → esagoni della storyline → fila di azioni → passi → note e contesto; Inizia e Fatta fissi in fondo.
const storyStrip = (missions, m, v, open) => {
  if (!v.story.name) return '';
  const list = v.story.list, me = list.indexOf(m.id), MAX = 10;
  const from = list.length <= MAX ? 0 : Math.max(0, Math.min(list.length - MAX, me - 4));
  const part = list.slice(from, from + MAX);
  const hex = id => {
    const x = missions[id];
    const cls = id === m.id ? 'me' : x.status === 'done' ? 'd' : '';
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
  };
  return `<button class="mstory" data-act="storyToggle" aria-expanded="${open}" aria-label="${esc(t('sheet.storyOpen'))}">
    <span class="msn">${esc(v.story.name)}</span>
    <span class="mstx">${from > 0 ? '<i>…</i>' : ''}${part.map(hex).join('')}${from + MAX < list.length ? '<i>…</i>' : ''}</span>
    <span class="mono">${v.story.done}/${list.length}</span>${glyph.chev}</button>`;
};

const actionRow = (m, v) => {
  const a = (act, ic, label, extra = '') => `<button class="ma" data-act="${act}" data-id="${esc(m.id)}"${extra}><span class="mac">${ic}</span><span class="mono">${esc(label)}</span></button>`;
  if (v.done) return `<div class="macts">${a('edit', glyph.pen, t('sheet.aEdit'))}</div>`;
  return `<div class="macts">
    ${a('queue', v.inQueue ? glyph.check : glyph.plus, v.inQueue ? t('sheet.aQueued') : t('sheet.aQueue'), ` aria-pressed="${v.inQueue}"`)}
    ${a('move', `<span class="mvr">${glyph.back}</span>`, m.plan && m.type !== 'evento' ? dm(m.plan) : t('sheet.aMove'))}
    ${a('edit', glyph.pen, t('sheet.aEdit'))}
    ${a('settle', glyph.close, t('sheet.aDrop'), ' data-how="drop"')}
  </div>`;
};

const stepsBlock = (m, v, splitUrl) => {
  const steps = m.steps || [];
  if (!steps.length) return v.done ? '' : `<a class="msplit" href="${esc(splitUrl)}" target="_blank" rel="noopener"><span class="mac">${glyph.plus}</span><b>${t('sheet.split')}</b><span class="arrow">${glyph.back}</span></a>`;
  return `<section class="blk"><div class="sech"><h3>${t('sheet.steps')}</h3><span class="mono">${v.stepsDone}/${steps.length}</span></div>${stepsList(m, v)}</section>`;
};

export const sheetHtml = ({ m, v, missions, places, timer, tab, splitUrl }) => {
  const c = missionContact(m);
  const fam = FAMILY[c];
  const storyOpen = tab === 'story' && v.story.name;
  return `<div class="veil msheet-veil mxv" data-act="shut"><div class="msheet msx fam-${fam}" role="dialog" aria-modal="true" aria-label="${esc(m.title)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <header class="mxhead">
      <div class="row1">${tagTo(c)}<span class="mono due">${v.wanted ? `${glyph.star} ` : ''}${esc(whenLabel(m, v.day))}</span></div>
      <h2 class="stitle">${esc(m.title)}</h2>
      ${metaLine(m)}
      ${blockLine(v.blocked, v.day)}
    </header>
    ${storyStrip(missions, m, v, !!storyOpen)}
    ${storyOpen ? `<section class="blk mstl">${storyList(missions, m, v)}</section>` : ''}
    ${actionRow(m, v)}
    ${v.done ? '' : hoursBadge(m)}
    ${stepsBlock(m, v, splitUrl)}
    ${notesBlock(m)}
    ${contextBlock(m, v, places, missions)}
    ${linkedBlock(missions, v)}
    <div class="mfoot">${buttons(m, v, timer)}</div>
    <div class="mfest" aria-hidden="true"><span class="mfc">${glyph.check}</span><b class="mono">+${closeXp(m)} XP</b></div>
  </div></div>`;
};

const settleWhy = (o, missions) => {
  const x = missions[o.id], by = missions[o.by];
  return o.why === 'prereq' ? t('ask.prereq', { v: by.title }) : t('ask.story', { s: x.story, d: dm((x.when || '').slice(0, 10) || x.due) });
};

export const askHtml = (o, missions, { n, tot }) => {
  const x = missions[o.id];
  const c = missionContact(x);
  return `<div class="veil ask-veil" data-act="askSkip"><div class="ask fam-${FAMILY[c]}" role="alertdialog" aria-modal="true" aria-labelledby="askT" data-act="noop">
    <div class="row1">${tag(c)}${tot > 1 ? `<span class="mono">${t('sheet.ofN', { a: n, b: tot })}</span>` : ''}</div>
    <h2 id="askT">${esc(t('ask.title', { v: x.title }))}</h2>
    <p>${esc(settleWhy(o, missions))}</p>
    <button class="go" data-act="settle" data-how="absorb" data-id="${esc(o.id)}" data-by="${esc(o.by)}">${glyph.check}<span>${t('ask.absorb')}</span><span class="mono">+${closeXp(x)} XP</span></button>
    <div class="two"><button class="done" data-act="settle" data-how="drop" data-id="${esc(o.id)}">${t('ask.drop')}</button><button class="done" data-act="settle" data-how="keep" data-id="${esc(o.id)}">${t('ask.keep')}</button></div>
  </div></div>`;
};

export const settleBox = (list, missions) => !list.length ? '' : `<section class="blk settle"><div class="sech"><h3>${t('ask.settleTitle')}</h3><span class="mono muted">${t('ask.settleWhy')}</span></div>
  ${list.map(o => {
    const x = missions[o.id], by = missions[o.by];
    const c = missionContact(x);
    return `<div class="strow fam-${FAMILY[c]}">
      <button class="stx" data-act="open" data-id="${esc(o.id)}"><b>${esc(x.title)}</b><span class="mono muted">${esc(o.why === 'prereq' ? t('ask.byPrereq', { v: by.title }) : t('ask.byStory', { v: by.title }))}</span></button>
      <div class="stb"><button class="go" data-act="settle" data-how="absorb" data-id="${esc(o.id)}" data-by="${esc(o.by)}">${t('ask.absorbThat')} <span class="mono">+${closeXp(x)}</span></button><button class="done" data-act="settle" data-how="drop" data-id="${esc(o.id)}">${t('ask.drop')}</button><button class="done" data-act="settle" data-how="keep" data-id="${esc(o.id)}">${t('ask.keepShort')}</button></div>
    </div>`;
  }).join('')}</section>`;
