// Vista per rami di una storyline (grill-me del 26/12/2026, docs/design.md "Missioni: cosa posso fare ora"): la main
// quest col suo + in cima, poi un ramo sotto l'altro (titolo del ramo col conto, sotto le sue missioni in ordine su una
// linea corta), le non fattibili più chiare, gli impegni con l'ora; in fondo "✓ n" che apre le fatte.
// La usano Missioni (aperta sul posto) e la pagina della storyline.
import { branchStrips, hotDate, doableNow, bareTitle, gameDay, missionContact } from '../core/index.js';
import { t } from './i18n.js';
import { glyph } from './draw.js';
import { esc } from './today.js';

const MON = d => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(t('tl.loc'), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
export const dmy = MON;
export const nm = m => esc(m.short || bareTitle(m.title));
// A destra solo la data se scade entro 7 giorni; per gli impegni giorno e ora.
export const rowWhen = (m, day) => m.type === 'evento' && m.when?.length >= 16 ? `${MON(m.when)} ${m.when.slice(11, 16)}` : hotDate(m, day) ? MON(hotDate(m, day)) : '';
export const mrow = (m, { day, off = false }) => {
  const w = rowWhen(m, day);
  return `<li class="nwr${off ? ' off' : ''}" data-act="open" data-id="${esc(m.id)}" role="button" tabindex="0"><span>${nm(m)}</span>${w ? `<span class="mono">${w}</span>` : ''}</li>`;
};

export const branchView = (name, { missions, nowMs, day, doneOpen = false, doneAct = 'ngDone' }) => {
  const b = branchStrips(missions, name, day), mq = missions[b.main], can = m => doableNow(m, missions, nowMs, day);
  const plus = m => `<button class="ngplus" data-act="plusOpen" data-story="${esc(name)}" data-to="${esc(m.id)}" data-c="${esc(missionContact(m))}" data-label="${esc(t('st.addTo', { v: m.short || m.title }))}" aria-label="${esc(t('st.addTo', { v: m.short || m.title }))}">${glyph.plus}</button>`;
  const d = mq && (mq.aim || mq.due || mq.when);
  const top = mq && mq.status !== 'done' ? `<div class="ngmq"><button class="ngmt" data-act="open" data-id="${esc(mq.id)}"><span>${nm(mq)}</span>${d ? `<span class="mono">${MON(d)}</span>` : ''}</button>${plus(mq)}</div>` : '';
  const branch = st => {
    const h = missions[st.head], steps = st.open.filter(id => id !== st.head).map(id => missions[id]);
    return `<li class="ngb"><button class="ngbh${h.status !== 'done' && !can(h) ? ' off' : ''}" data-act="open" data-id="${esc(h.id)}"><b>${nm(h)}</b><span class="mono">${st.done.length}/${st.done.length + st.open.length}</span></button>
      ${steps.length ? `<ol class="ngbl">${steps.map(m => mrow(m, { day, off: !can(m) })).join('')}</ol>` : ''}</li>`;
  };
  const done = Object.values(missions).filter(m => m.story === name && m.status === 'done' && !m.dropped).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const fold = done.length ? `<button class="ngdn mono" data-act="${doneAct}" aria-expanded="${doneOpen}">${glyph.check} ${done.length}</button>
    ${doneOpen ? `<ol class="ngdl">${done.map(m => `<li class="nwr" data-act="open" data-id="${esc(m.id)}" role="button" tabindex="0"><span>${nm(m)}</span>${m.doneAt ? `<span class="mono">${MON(gameDay(m.doneAt))}</span>` : ''}</li>`).join('')}</ol>` : ''}` : '';
  return `<div class="ngv">${top}${b.strips.length ? `<ol class="ngbs">${b.strips.map(branch).join('')}</ol>` : ''}${fold}</div>`;
};
