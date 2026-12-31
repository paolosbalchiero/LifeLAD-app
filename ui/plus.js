// Il + e Modifica (tavola 10: anteprima A, la matita apre le righe B; scelta di Pol il 22/12). Solo disegno.
import { FAMILY, LAD_CONTACTS, LAD_TO_OLD, OLD_TO_LAD, missionContact, estimate, closeXp, calendarDay, minuteOfDay, isWaitStep, below, orderStory, canDelete, draftSlot, clashes, nextSlot, slotClock, phaseOf, bareTitle } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm } from './today.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const pad = n => String(n).padStart(2, '0');
const hm = ms => { const m = minuteOfDay(ms); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const nextDay = d => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const prevDay = d => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const lad = c => OLD_TO_LAD[c] || c;
export const localDT = ms => `${calendarDay(ms)}T${hm(ms)}`;

const contactOf = (d, missions) => {
  const m = d.missionId && missions[d.missionId];
  return m ? missionContact(m) : d.contact ? missionContact({ contact: d.contact, story: d.story }) : null;
};

export const whenText = (d, today) => {
  if (d.kind === 'done' || d.kind === 'time') {
    const at = d.at ?? Date.now();
    const day = calendarDay(at);
    const w = day === today ? t('plus.today') : day === prevDay(today) ? t('plus.yesterday') : `${wd(day)} ${dm(day)}`;
    return d.kind === 'time' && d.mins ? `${w} · ${hm(at - d.mins * 60000)}–${hm(at)}` : `${w} · ${hm(at)}`;
  }
  if (d.kind === 'timer') return t('plus.now');
  const slot = d.kind === 'edit' ? draftSlot(d) : null;
  if (slot || (d.kind === 'edit' && !d.event && d.plan)) {
    const day = d.event ? d.day : d.plan;
    const w = day === today ? t('plus.today') : day === nextDay(today) ? t('plus.tomorrow') : `${wd(day)} ${dm(day)}`;
    return slot ? `${w} · ${slotClock(slot.start)}–${slotClock(slot.end)}` : phaseOf(d.planAt) ? `${w} · ${t(`ph.${d.planAt}`)}` : w;
  }
  if (!d.day) return t('plus.noDate');
  const w = d.day === today ? t('plus.today') : d.day === nextDay(today) ? t('plus.tomorrow') : `${wd(d.day)} ${dm(d.day)}`;
  return d.event ? `${w} · ${d.time || '09:00'}` : t('plus.byDay', { d: w });
};

const actOf = (d, missions) => {
  const m = d.missionId && missions[d.missionId];
  if (d.kind === 'done') return m && d.step >= 0 ? t('plus.act.step') : m ? t('plus.act.done') : t('plus.act.doneNew');
  if (d.kind === 'time') return t('plus.act.time');
  if (d.kind === 'timer') return t('plus.act.timer');
  if (d.kind === 'edit') return t('plus.act.edit');
  return d.event ? t('plus.act.event') : t('plus.act.new');
};

export const goLabel = (d, missions) => {
  const m = d.missionId && missions[d.missionId];
  if (d.kind === 'done') return m && d.step >= 0 ? t('plus.go.step') : m ? t('plus.go.close') : t('plus.go.doneNew');
  if (d.kind === 'time') return d.closeToo && m ? t('plus.go.timeClose', { n: d.mins || 0 }) : t('plus.go.time', { n: d.mins || 0 });
  if (d.kind === 'timer') return t('plus.go.timer');
  if (d.kind === 'edit') return t('plus.go.save');
  return d.event ? t('plus.go.event') : t('plus.go.new');
};

const titleOf = (d, missions) => {
  const m = d.missionId && missions[d.missionId];
  if (m && d.kind === 'done' && d.step >= 0) return m.steps?.[d.step]?.t || m.title;
  return m ? m.title : d.title;
};

const dots = w => w === 'E' ? '<span class="mono">E</span>' : `<span class="wdots">${[1, 2, 3].map(i => `<i class="${i <= w ? 'on' : ''}"></i>`).join('')}</span>`;
const chip = (row, html, cls = '') => `<button class="pchip${cls}" data-act="plusEdit" data-row="${row}">${html}</button>`;
const bigBtn = (label, xp, ok) => `<button class="pgo" data-act="plusGo"${ok ? '' : ' disabled'}>${glyph.check}<span>${esc(label)}</span>${xp ? `<span class="mono">+${xp} XP</span>` : ''}</button>`;

export const plusOk = (d, missions) => d.kind === 'edit' ? !!d.title.trim()
  : d.missionId && missions[d.missionId] ? true : !!(d.title || '').trim() && (d.kind !== 'time' || (d.mins || 0) >= 1);

// ---------- anteprima A ----------
const EXAMPLES = ['done', 'time', 'timer', 'due'];

export const previewHtml = (p, { missions, today, xp }) => {
  const d = p.draft;
  if (!p.text.trim()) return `<div class="pexs">${EXAMPLES.map(k => `<button class="pex" data-act="plusEx" data-text="${esc(t(`plus.fill.${k}`))}">${esc(t(`plus.ex.${k}`))}</button>`).join('')}</div><p class="mono muted phint">${t('plus.hint')}</p>`;
  const c = contactOf(d, missions);
  const m = d.missionId && missions[d.missionId];
  const isNew = !m;
  const chips = [
    chip('when', esc(whenText(d, today))),
    (d.kind === 'time' || (isNew && d.kind !== 'timer')) && d.mins ? chip('mins', `${d.mins} min`) : '',
    isNew && (d.kind === 'new' || d.kind === 'done') && !d.event ? chip('weight', dots(d.weight)) : '',
    isNew && d.story ? chip('story', esc(d.story)) : '',
    isNew && d.people ? chip('people', `${icon('persone', 'ic s13')}${esc(d.people)}`) : '',
    isNew && d.links?.length ? chip('links', `↗ ${esc(d.links.map(l => l.t).join(', '))}`) : ''
  ].join('');
  const which = p.candidates.length > (m ? 1 : 0) || m;
  return `<div class="pv${c ? ` fam-${FAMILY[c]}` : ' nofam'}${p.swap ? ' swap' : ''}">
    <div class="pvrow">${c ? `<button class="ptag" data-act="plusEdit" data-row="contact">${icon(c, 'ic')}${esc(t(`contact.${c}`))}</button>` : `<button class="ptag" data-act="plusEdit" data-row="contact">${t('plus.pickContact')}</button>`}<span class="pact mono">${esc(actOf(d, missions))}</span><button class="pen" data-act="plusEdit" aria-label="${t('plus.edit')}">${glyph.pen}</button></div>
    <h3>${esc(titleOf(d, missions) || t('plus.untitled'))}</h3>
    ${m && d.kind === 'done' && d.step >= 0 ? `<span class="mono psub">${esc(m.title)}</span>` : ''}
    <div class="pchips">${chips}</div>
    ${d.kind === 'time' && m ? `<button class="ptog${d.closeToo ? ' on' : ''}" data-act="plusToggle" aria-pressed="${!!d.closeToo}"><span class="sw"></span><span>${t('plus.closeToo')} <b class="mono">+${closeXp(m)} XP</b></span></button>` : ''}
    ${which && d.kind !== 'new' ? `<button class="pwhich mono" data-act="plusWhich">${p.which ? t('plus.whichClose') : m ? t('plus.notThis') : t('plus.maybe', { n: p.candidates.length })}</button>` : ''}
  </div>
  ${p.which ? whichHtml(p, missions) : ''}
  ${bigBtn(goLabel(d, missions), xp, plusOk(d, missions))}`;
};

const whichHtml = (p, missions) => {
  const d = p.draft;
  const m = d.missionId && missions[d.missionId];
  const ids = [...new Set([...(m ? [m.id] : []), ...p.candidates.map(x => x.id)])];
  const row = (on, act, attrs, title, sub, fam) => `<button class="crow${on ? ' on' : ''}" data-act="${act}" ${attrs}><span class="cbar${fam ? ` fam-${fam}` : ''}"></span><span class="ct"><b>${esc(title)}</b><span class="mono muted">${esc(sub)}</span></span><span class="rad"></span></button>`;
  const steps = m && d.kind === 'done' ? (m.steps || []).map((s, i) => ({ s, i })).filter(x => !x.s.done && !isWaitStep(x.s)).slice(0, 4) : [];
  return `<div class="pwhichl">
    ${ids.map(id => { const x = missions[id]; return row(d.missionId === id && d.step < 0, 'plusMission', `data-id="${esc(id)}"`, x.title, `${x.story ? x.story + ' · ' : ''}${estimate(x)} min · +${closeXp(x)} XP`, FAMILY[missionContact(x)]); }).join('')}
    ${steps.map(({ s, i }) => row(d.step === i, 'plusMission', `data-id="${esc(m.id)}" data-step="${i}"`, t('plus.onlyStep', { v: s.t }), t('plus.onlyStepSub'), FAMILY[missionContact(m)])).join('')}
    ${row(!m, 'plusMission', 'data-id=""', t('plus.none'), d.kind === 'time' ? t('plus.noneTime') : t('plus.noneSub', { v: d.title || p.text }), '')}
  </div>`;
};

// Inizio, fine e a cosa si sovrappone (Pol, 31/12). Inizio e durata sono i dati, la fine si ricava.
const timeHtml = (d, missions) => {
  const slot = draftSlot(d), next = nextSlot(missions, slot), hit = missions[d.missionId]?.status === 'done' ? [] : clashes(missions, slot);
  const hours = x => `${slotClock(x.start)}–${slotClock(x.end)}`;
  return `<div class="ptwo"><label class="ptime"><span class="mono">${t('plus.start')}</span><input class="pinp" type="time" data-f="start" value="${slot ? slotClock(slot.start) : ''}"></label>
    <label class="ptime"><span class="mono">${t('plus.end')}</span><input class="pinp" type="time" data-f="end" value="${slot ? slotClock(slot.end) : ''}"${slot ? '' : ' disabled'}></label></div>
    ${slot ? `<div class="pquick">${[30, 60, 90, 120, 180].map(n => `<button class="${Number(d.mins) === n ? 'on' : ''}" data-act="plusSet" data-f="mins" data-v="${n}">${n < 60 ? `${n}′` : `${n / 60}h`.replace('.', ',')}</button>`).join('')}</div>` : ''}
    ${next && next.start !== slot.end ? `<button class="puntil" data-act="plusSet" data-f="mins" data-v="${next.start - slot.start}"><span>${esc(t('plus.until', { v: bareTitle(next.title) }))}</span><b class="mono">${slotClock(next.start)}</b></button>` : ''}
    ${hit.length ? `<div class="pclash" role="status">${glyph.warning}<div>${t('plus.clash')} ${hit.map(x => `<b>${esc(bareTitle(x.title))}</b> <span class="mono">${hours(x)}</span>`).join('<br>')}</div></div>` : ''}`;
};

// ---------- righe B ----------
const seg = (field, opts, cur) => `<div class="pseg">${opts.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-act="plusSet" data-f="${field}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;

const rowHtml = (key, label, value, editor, open) => `<div class="prow${open ? ' open' : ''}" data-row="${key}">
  <button class="prh" data-act="plusRow" data-row="${key}" aria-expanded="${open}"><span class="mono pl">${esc(label)}</span><span class="pval">${value}</span><span class="chev">${glyph.chev}</span></button>
  <div class="ped"><div class="pedi">${editor}</div></div></div>`;

export const editHtml = (p, { missions, today, stories, xp, places = {} }) => {
  const d = p.draft;
  const m = d.missionId && missions[d.missionId];
  const c = contactOf(d, missions);
  const compose = d.kind !== 'edit';
  const isNew = !m || d.kind === 'edit';
  const rows = [];
  if (compose) rows.push(rowHtml('kind', t('plus.r.kind'), esc(actOf(d, missions)),
    seg('kind', [['done', t('plus.k.done')], ['time', t('plus.k.time')], ['timer', t('plus.k.timer')], ['new', t('plus.k.new')]], d.kind), p.open === 'kind'));
  if (compose && d.kind !== 'new') rows.push(rowHtml('mission', t('plus.r.mission'), m ? `<span class="pbar fam-${FAMILY[missionContact(m)]}"></span>${esc(m.title)}` : esc(t('plus.none')), whichHtml(p, missions), p.open === 'mission'));
  if (isNew) rows.push(rowHtml('title', t('plus.r.title'), esc(d.title || '—'), `<input class="pinp" type="text" data-f="title" value="${esc(d.title)}" autocomplete="off">`, p.open === 'title'));
  // Quando
  let whenEd;
  if (d.kind === 'done' || d.kind === 'time') {
    const at = d.at ?? Date.now();
    whenEd = `<div class="pquick">${[['now', t('plus.now')], ['hour', t('plus.hourAgo')], ['morning', t('plus.morning')], ['yevening', t('plus.yEvening')]].map(([v, l]) => `<button data-act="plusAt" data-v="${v}">${esc(l)}</button>`).join('')}</div>
      <input class="pinp" type="datetime-local" data-f="at" value="${localDT(at)}">`;
  } else if (d.kind !== 'timer') {
    const edit = d.kind === 'edit';
    whenEd = `${seg('event', [['false', t('plus.due')], ['true', t('plus.appointment')]], !!d.event)}
      <div class="pquick">${[['', t('plus.noDate')], [today, t('plus.today')], [nextDay(today), t('plus.tomorrow')]].map(([v, l]) => `<button class="${(d.day || '') === v ? 'on' : ''}" data-act="plusSet" data-f="day" data-v="${v}">${esc(l)}</button>`).join('')}</div>
      <div class="ptwo"><input class="pinp" type="date" data-f="day" value="${d.day || ''}">${d.event && !edit ? `<input class="pinp" type="time" data-f="time" value="${d.time || '09:00'}">` : ''}</div>
      ${edit && d.event && d.day ? timeHtml(d, missions) : ''}
      ${edit && !d.event ? `<span class="mono psubl">${t('plus.doIt')}</span><div class="pquick">${[['', '—'], [today, t('plus.today')], [nextDay(today), t('plus.tomorrow')]].map(([v, l]) => `<button class="${(d.plan || '') === v ? 'on' : ''}" data-act="plusSet" data-f="plan" data-v="${v}">${esc(l)}</button>`).join('')}</div>
      <input class="pinp" type="date" data-f="plan" value="${d.plan || ''}">${d.plan ? timeHtml(d, missions) : ''}` : ''}`;
  }
  if (whenEd) rows.push(rowHtml('when', t('plus.r.when'), esc(whenText(d, today)), whenEd, p.open === 'when'));
  if (isNew) rows.push(rowHtml('contact', t('plus.r.contact'), c ? `${icon(c, 'ic')}${esc(t(`contact.${c}`))}` : '—',
    `<div class="pcons">${LAD_CONTACTS.map(k => `<button class="fam-${FAMILY[k]}${c === k ? ' on' : ''}" data-act="plusSet" data-f="contact" data-v="${k}">${icon(k, 'ic')}<span>${esc(t(`contact.${k}`))}</span></button>`).join('')}</div>`, p.open === 'contact'));
  if (d.kind === 'time' || (isNew && d.kind !== 'timer' && !(d.kind === 'edit' && draftSlot(d)))) rows.push(rowHtml('mins', t('plus.r.mins'), d.mins ? `${d.mins} min` : '—',
    `<div class="pquick">${[10, 15, 30, 45, 60, 90, 120].map(n => `<button class="${Number(d.mins) === n ? 'on' : ''}" data-act="plusSet" data-f="mins" data-v="${n}">${n}</button>`).join('')}</div><input class="pinp pshort" type="number" min="1" max="600" inputmode="numeric" data-f="mins" value="${d.mins || ''}">`, p.open === 'mins'));
  if (isNew && d.kind !== 'time' && d.kind !== 'timer' && !d.event) rows.push(rowHtml('weight', t('plus.r.weight'), dots(d.weight),
    seg('weight', [[1, t('plus.w1')], [2, t('plus.w2')], [3, t('plus.w3')]], d.weight), p.open === 'weight'));
  if (isNew && d.kind !== 'time') {
    rows.push(rowHtml('story', t('plus.r.story'), esc(d.story || '—'), `<input class="pinp" type="text" list="plusStories" data-f="story" value="${esc(d.story)}" autocomplete="off"><datalist id="plusStories">${stories.map(s => `<option value="${esc(s)}">`).join('')}</datalist>`, p.open === 'story'));
    // Porta a (albero, 26/12): una missione aperta della stessa storyline, non sé stessa né un suo ramo.
    if (d.story) {
      const no = d.missionId ? below(missions, d.missionId) : new Set();
      const opts = orderStory(Object.values(missions).filter(x => x.story === d.story && x.status !== 'done' && x.id !== d.missionId && !no.has(x.id)), today);
      const to = missions[d.to];
      rows.push(rowHtml('to', t('st.leadsTo'), esc(to ? to.short || to.title : '—'),
        `<div class="pquick">${[['', t('st.none')], ...opts.map(x => [x.id, x.short || x.title])].map(([v, l]) => `<button class="${(d.to || '') === v ? 'on' : ''}" data-act="plusSet" data-f="to" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`, p.open === 'to'));
    }
    rows.push(rowHtml('people', t('plus.r.people'), esc(d.people || '—'), `<input class="pinp" type="text" data-f="people" value="${esc(d.people)}" autocomplete="off">`, p.open === 'people'));
    const at = places[d.placeId];
    rows.push(rowHtml('place', t('plus.r.place'), esc(at ? (at.branch ? `${at.name} · ${at.branch}` : at.name) : '—'),
      `<div class="pquick">${[['', '—'], ...Object.values(places).map(x => [x.id, x.branch ? `${x.name} · ${x.branch}` : x.name]).sort((a, b) => a[1].localeCompare(b[1]))].map(([v, l]) => `<button class="${(d.placeId || '') === v ? 'on' : ''}" data-act="plusSet" data-f="placeId" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`, p.open === 'place'));
    rows.push(rowHtml('links', t('plus.r.links'), d.links?.length ? esc(d.links.map(l => l.t).join(', ')) : '—',
      `${(d.links || []).map((l, i) => `<div class="plink"><a href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t)} ↗</a><button data-act="plusLinkDel" data-i="${i}" aria-label="${t('plus.remove')}">${glyph.close}</button></div>`).join('')}<input class="pinp" type="url" data-f="link" placeholder="https://…" autocomplete="off">`, p.open === 'links'));
  }
  if (d.kind === 'edit') rows.push(rowHtml('notes', t('plus.r.notes'), esc((d.notes || '—').slice(0, 40)) + (d.notes.length > 40 ? '…' : ''), `<textarea class="pinp pta" rows="4" data-f="notes">${esc(d.notes)}</textarea>`, p.open === 'notes'));
  return `<div class="prows${p.swap ? ' slide' : ''}">${compose ? `<button class="pback" data-act="plusBack">${glyph.back}<span>${t('plus.preview')}</span></button>` : ''}${rows.join('')}</div>
  ${d.kind === 'edit' ? stepsHtml(d, p.stepOpen) : ''}
  ${bigBtn(goLabel(d, missions), compose ? xp : 0, plusOk(d, missions))}
  ${d.kind === 'edit' && canDelete(m) ? `<button class="delbtn" data-act="missionDel">${t('plus.remove')}</button>` : ''}`;
};

// Passi di una missione in Modifica: tocca un passo per cambiarlo, + in fondo.
const stepsHtml = (d, open) => `<section class="psteps"><div class="sech"><h3>${t('sheet.steps')}</h3><span class="mono muted">${(d.steps || []).length}</span></div>
  <ol>${(d.steps || []).map((s, i) => `<li data-i="${i}" class="${String(open) === String(i) ? 'open' : ''}${s.done ? ' d' : ''}">
    <button class="psh" data-act="stepOpen" data-i="${i}"><span class="sn">${s.done ? glyph.check : isWaitStep(s) ? glyph.clock : i + 1}</span><span class="stt">${esc(s.t)}</span><span class="mono sm">${s.min ? s.min + '′' : ''}</span></button>
    <div class="ped"><div class="pedi"><input class="pinp" type="text" data-step="${i}" data-sf="t" value="${esc(s.t)}" autocomplete="off">
      <div class="pstool"><label class="mono">min <input class="pinp pshort" type="number" min="0" max="600" inputmode="numeric" data-step="${i}" data-sf="min" value="${s.min || ''}"></label>
      <button class="${isWaitStep(s) ? 'on' : ''}" data-act="stepWait" data-i="${i}">${glyph.clock}<span>${t('plus.wait')}</span></button>
      <button data-act="stepMove" data-i="${i}" data-d="-1" aria-label="${t('plus.up')}"${i === 0 ? ' disabled' : ''}>↑</button><button data-act="stepMove" data-i="${i}" data-d="1" aria-label="${t('plus.down')}"${i === d.steps.length - 1 ? ' disabled' : ''}>↓</button>
      <button class="del" data-act="stepDel" data-i="${i}">${t('plus.remove')}</button></div></div></div></li>`).join('')}
    <li class="padd"><span class="sn">${glyph.plus}</span><input class="pinp" type="text" data-f="newStep" placeholder="${t('plus.addStep')}" autocomplete="off" enterkeyhint="done"></li></ol></section>`;

// Il foglio intero. La frase (se c'è) resta ferma: si ridisegna solo il corpo.
export const plusSheetHtml = (p, ctx) => `<div class="veil msheet-veil plus-veil" data-act="plusShut"><div class="msheet plus" role="dialog" aria-modal="true" aria-label="${p.draft.kind === 'edit' ? t('plus.editTitle') : t('plus.title')}" data-act="noop">
  <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="plusShut" aria-label="${t('close')}">${glyph.close}</button></div>
  <div class="phead${p.draft.kind === 'edit' ? ' stick' : ''}"><h2>${p.draft.kind === 'edit' ? t('plus.editTitle') : t('plus.title')}</h2>${p.ctxLabel ? `<span class="mono muted">${esc(p.ctxLabel)}</span>` : ''}${p.draft.kind === 'edit' ? `<button class="psave" data-act="plusGo">${t('plus.go.save')}</button>` : ''}</div>
  ${p.draft.kind === 'edit' ? '' : `<div class="pfield"><textarea id="plusText" rows="2" placeholder="${t('plus.placeholder')}" autocapitalize="sentences" enterkeyhint="done">${esc(p.text)}</textarea></div>`}
  <div id="plusBody">${p.view === 'edit' ? editHtml(p, ctx) : previewHtml(p, ctx)}</div>
</div></div>`;

export const plusBodyHtml = (p, ctx) => p.view === 'edit' ? editHtml(p, ctx) : previewHtml(p, ctx);
