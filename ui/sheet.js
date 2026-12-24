// Scheda missione (docs/design.md, tavola 5, alternativa D). Solo disegno: le azioni le fa app.js.
import { personChips } from './people.js';
import { FAMILY, missionContact, estimate, closeXp, isWaitStep } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, HEX, tag, whenLabel, metaLine, linkWhy } from './today.js';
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
  return `${v.chunk && !v.chunk.waiting ? `<span class="mono muted">${t('sheet.piece', { n: v.chunk.min })}</span>` : ''}
  <ol class="ssteps">${steps.map((s, i) => {
    const w = isWaitStep(s);
    const cls = `${s.done ? 'd' : i === v.current ? 'n' : ''}${w ? ' wa' : ''}`;
    return `<li class="${cls}"><button class="sb" data-act="step" data-id="${esc(m.id)}" data-i="${i}" aria-label="${s.done ? t('sheet.stepUndo') : t('stepDone')}">${s.done ? glyph.check : w ? glyph.clock : i + 1}</button><span class="stt">${linkify(s.t)}${w && !s.done ? `<small class="mono">${t('sheet.waitHint')}</small>` : ''}</span><span class="mono sm">${w || !s.min ? '' : `${s.min}′`}</span></li>`;
  }).join('')}</ol>`;
};

const storyList = (missions, m, v) => `<div class="sech"><h3>${esc(v.story.name)}</h3><span class="mono muted">${t('sheet.ofN', { a: v.story.done, b: v.story.list.length })}</span></div>
  <button class="more addin" data-act="plusOpen" data-story="${esc(v.story.name)}" data-c="${esc(m.contact)}" data-label="${esc(t('plus.ctxStory', { v: v.story.name }))}">${glyph.plus}<span>${esc(t('plus.newIn', { v: v.story.name }))}</span></button>
  <ol class="story">${v.story.list.map(id => {
    const x = missions[id];
    const me = id === m.id;
    const side = me ? `<span class="mono">${t('sheet.thisOne')}</span>` : x.dropped ? `<span class="mono muted">${t('sheet.dropped')}</span>` : x.due ? `<span class="mono muted">${dm(x.due)}</span>` : '<span></span>';
    return `<li class="${x.status === 'done' ? 'd' : me ? 'me' : ''} fam-${FAMILY[missionContact(x)]}"${me ? '' : ` data-act="open" data-id="${esc(id)}"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg><span>${esc(x.title)}</span>${side}</li>`;
  }).join('')}</ol>`;

const notesBlock = m => {
  const links = [...(m.links || []), ...(m.link ? [{ t: m.link, u: m.link }] : [])].filter(l => /^https?:\/\//.test(l.u || ''));
  if (!links.length && !m.notes) return '';
  return `<section class="blk"><div class="sech"><h3>${t('sheet.notes')}</h3></div>
    ${links.map(l => `<a class="link" href="${esc(l.u)}" target="_blank" rel="noopener"><span>${esc(l.t || l.u)}</span><span class="mono muted">↗</span></a>`).join('')}
    ${m.notes ? `<p class="note">${linkify(m.notes)}</p>` : ''}</section>`;
};

const contextBlock = (m, v, places) => {
  const rows = [];
  const ppl = String(m.people || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean);
  if (ppl.length) rows.push([t('sheet.with'), personChips(ppl)]);
  // Il posto si tocca e apre la sua scheda (review del 24/12).
  const where = [...(m.ctx || []).map(k => `<span class="chip">${esc(t(`ctx.${k}`))}</span>`),
    ...(m.placeId && places[m.placeId] ? [`<button class="chip pchip" data-act="placeCard" data-id="${esc(m.placeId)}">${icon('casa', 'ic s13')}${esc(places[m.placeId].name)}</button>`] : m.place ? [`<span class="chip">${esc(m.place)}</span>`] : [])];
  if (where.length) rows.push([t('sheet.where'), where.join('')]);
  if (v.story.name) rows.push([t('sheet.story'), `<b>${esc(v.story.name)}</b> <span class="mono muted">${v.story.done}/${v.story.list.length}</span>`]);
  if (m.due) rows.push([t('sheet.due'), `${dm(m.due)}${!v.done && m.due < v.day ? ` · <b class="late">${t('sheet.passed')}</b>` : ''}`]);
  rows.push([t('sheet.energy'), `${t(`sheet.energyLv.${Number(m.energy) || 2}`)} · ${estimate(m)} min`]);
  if (v.unlocks.length) rows.push([t('sheet.unlocks'), `${v.unlocks.length}`]);
  return `<section class="blk"><div class="sech"><h3>${t('sheet.context')}</h3></div><dl class="kv">${rows.map(([a, b]) => `<dt class="mono">${a}</dt><dd>${b}</dd>`).join('')}</dl></section>`;
};

const linkedBlock = (missions, v) => !v.linked.length ? '' : `<section class="blk">
  <div class="sech"><h3>${t('sheet.also')}</h3><span class="mono muted">${t('sheet.comboUpTo', { xp: v.comboMax })}</span></div>
  ${v.linked.map(o => {
    const x = missions[o.id];
    const c = missionContact(x);
    return `<button class="lrow fam-${FAMILY[c]}" data-act="open" data-id="${esc(o.id)}"><span class="lkbar"></span><span class="lc">${tag(c, 'tc')}<b>${esc(x.title)}</b><span class="mono muted">${esc(linkWhy(o.link))} · ${estimate(x)} min · +${o.xp} XP <span class="cb">+${o.combo} ${t('combo')}</span></span></span><span class="arrow">${glyph.back}</span></button>`;
  }).join('')}</section>`;

export const sheetHtml = ({ m, v, missions, places, timer, tab }) => {
  const c = missionContact(m);
  const fam = FAMILY[c];
  const showStory = tab === 'story' && v.story.name;
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet" role="dialog" aria-modal="true" aria-label="${esc(m.title)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop fam-${fam}">
      <div class="row1">${tag(c)}<span class="mono due">${v.wanted ? `${glyph.star} ` : ''}${esc(whenLabel(m, v.day))}</span></div>
      <h2 class="stitle">${esc(m.title)}</h2>
      ${metaLine(m)}
      ${blockLine(v.blocked, v.day)}
      ${nextStep(m, v)}
      ${buttons(m, v, timer)}
    </div>
    <section class="blk">
      ${v.story.name ? `<div class="tabs" role="tablist"><button role="tab" aria-selected="${!showStory}" class="${showStory ? '' : 'on'}" data-act="tab" data-tab="steps"><span>${t('sheet.steps')}</span><span class="mono">${v.stepsDone}/${(m.steps || []).length}</span></button><button role="tab" aria-selected="${!!showStory}" class="${showStory ? 'on' : ''}" data-act="tab" data-tab="story"><span>${t('sheet.storyTab')}</span><span class="mono">${v.story.done}/${v.story.list.length}</span></button></div>`
        : `<div class="sech"><h3>${t('sheet.steps')}</h3><span class="mono muted">${v.stepsDone}/${(m.steps || []).length}</span></div>`}
      ${showStory ? storyList(missions, m, v) : stepsList(m, v)}
    </section>
    ${notesBlock(m)}
    ${contextBlock(m, v, places)}
    ${linkedBlock(missions, v)}
    <div class="sfoot">${v.done ? '<span></span>' : `<button class="pill2" data-act="queue" aria-pressed="${v.inQueue}">${v.inQueue ? glyph.check : glyph.plus}<span>${v.inQueue ? t('sheet.inQueue') : t('sheet.toQueue')}</span></button>`}${v.done || m.type === 'evento' ? '' : `<button class="pill2${m.plan ? ' on' : ''}" data-act="plan" data-id="${esc(m.id)}">${icon('evento', 'ic s13')}<span>${m.plan ? t('ag.planOn', { d: dm(m.plan) }) : t('ag.planFor')}</span></button>`}<button class="pill2" data-act="edit" data-id="${esc(m.id)}">${glyph.pen}<span>${t('plus.editTitle')}</span></button></div>
  </div></div>`;
};

// Domanda dopo una chiusura (e riquadro "Da sistemare"): una missione precedente è ancora aperta.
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
