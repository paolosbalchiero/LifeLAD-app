// Le schermate intere delle tessere di Oggi (Pol, 28/12/2026): il fumetto resta solo alla linea del giorno. Sonno, energia,
// passi e allenamento aprono la scheda del Personaggio (ui/trend.js); qui ci sono giornata, meteo, storyline e scadenze.
// In cima c'è il posto del Lad (`#tclad`), che ci arriva dalla testata.
import { t } from './i18n.js';
import { glyph } from './draw.js';
import { esc, HEX } from './today.js';
import { dayShort } from './trend.js';
import { branchView } from './branches.js';
import { FLAME, hexes, wIcon, POT } from './tiles.js';

export const LAD_SEAT = '<div class="tclad" id="tclad"></div>';
const mono = s => `<span class="mono">${s}</span>`;
const shell = (fam, label, body) => `<div class="veil msheet-veil mc-veil" data-act="trShut"><div class="msheet mcard tcard fam-${fam}" role="dialog" aria-modal="true" aria-label="${esc(label)}" data-act="noop">
  <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="trShut" aria-label="${t('close')}">${glyph.close}</button></div>${LAD_SEAT}${body}</div></div>`;
const row = (id, left, title, right) => `<${id ? `button data-act="open" data-id="${esc(id)}"` : 'div'} class="tcrow">${left}<span>${esc(title)}</span>${right}</${id ? 'button' : 'div'}>`;

// Colonne: altezza da 0 a 1, sotto l'etichetta; quella accesa è adesso.
const cols = (list, line = null) => `<div class="tccols">${line == null ? '' : `<i class="tcavg" style="bottom:calc(22px + (100% - 44px) * ${line.toFixed(3)})"></i>`}${list.map(x => `<div class="${x.on ? 'on' : ''}"><b>${x.top ?? ''}</b><i style="height:calc((100% - 44px) * ${Math.max(.02, x.v).toFixed(3)})"></i><span class="mono">${x.lab}</span></div>`).join('')}</div>`;

const PAGE = {
  xp: d => {
    const max = Math.max(d.xpAvg, ...d.xpDays.map(x => x.xp), 1), wd = x => new Date(`${x.day}T12:00:00Z`).toLocaleDateString(t('tl.loc'), { weekday: 'narrow', timeZone: 'UTC' }).toUpperCase();
    return `<div class="trn"><strong>${d.xp}<small>XP</small></strong><button class="tcfl" data-act="det" data-k="streak" aria-label="${esc(t('tl.streakLabel', { n: d.streak }))}">${FLAME}<b>${d.streak}</b></button></div>
    ${cols(d.xpDays.map(x => ({ v: x.xp / max, lab: wd(x), on: x.day === d.day })), d.xpAvg / max)}
    <div class="tcstat">${mono(d.closed === 1 ? t('tl.closedOne') : t('tl.closed', { n: d.closed }))}${mono(`${d.timerMin}′`)}${mono(t('tl.avg', { n: d.xpAvg }))}</div>
    <div class="tclist">${d.did.map(x => row(x.id, `<i class="tcdot fam-${x.fam}"></i>`, x.title, `<b>+${x.xp}</b>`)).join('')}</div>`;
  },
  me: d => {
    const w = d.meteo, hs = w.hours || [], lo = Math.min(...hs.map(h => h.temp)), hi = Math.max(...hs.map(h => h.temp), lo + 1);
    return `<div class="trn"><strong>${w.temp}<small>°</small></strong><span class="mono">Milano<br>↑${w.max}° ↓${w.min}°</span></div>
    ${hs.length ? `${cols(hs.map((h, i) => ({ v: .12 + .88 * (h.temp - lo) / (hi - lo), top: `${h.temp}°`, lab: h.h, on: !i })))}
    <div class="tchrs">${hs.map(h => `<span>${wIcon(h.code, h.h >= 7 && h.h < 18)}<i class="mono">${h.rain >= 10 ? `${h.rain}%` : ''}</i></span>`).join('')}</div>` : ''}
    <div class="tcstat">${mono(t('tl.meteoAt', { t: new Date(w.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) }))}</div>`;
  },
  sy: (d, { missions, nowMs, doneOpen }) => {
    const s = d.stories.find(x => x.name === d.storyName);
    return `<div class="trn"><strong>${s.done}<small>/${s.total}</small></strong></div><h2 class="spname">${esc(s.name)}</h2>${hexes(s.done, s.total)}
    ${branchView(s.name, { missions, nowMs, day: d.day, doneOpen, doneAct: 'tcDone' })}`;
  },
  // I pasti di oggi (Pol, 29/12): anteprima di CookLAD; la sezione vera arriva con la riga dei LAD nel Personaggio.
  cook: d => {
    const m = d.meals, slot = x => x.slot ? x.slot : x.t;
    return `<div class="trn"><strong>${m.kcal ?? m.slots.filter(Boolean).length}<small>${m.kcal != null ? 'kcal' : '/3'}</small></strong></div>
    <div class="tclist">${m.list.length ? m.list.map(x => row(null, `<i class="tcdot fam-musica"></i>`, x.what, mono(`${esc(slot(x))}${x.kcal != null ? ` · ${x.kcal}` : ''}`))).join('') : `<p class="mono muted">${t('tl.mealsNone')}</p>`}</div>
    <button class="tcgo" data-act="ladOpen" data-lad="cook">${POT}<span>${t('tl.cook')}</span></button>`;
  },
  du: d => `<div class="trn"><strong>${d.dues.length}</strong></div>
    <div class="tclist">${d.dues.map(x => row(x.id, `<i class="tcdot fam-${x.fam}"></i>`, x.title, mono(t(x.today ? 'o2.today' : 'o2.tomorrow')))).join('')}</div>`
};
const NAME = { cook: d => t('tl.meals', { n: d.meals.slots.filter(Boolean).length }), xp: d => t('tl.xpLabel', { n: d.xp }), me: d => t('tl.meteoLabel', { n: d.meteo.temp }), sy: d => d.storyName, du: d => t(d.dues.length === 1 ? 'o2.duesOne' : 'o2.duesN', { n: d.dues.length }) };
const FAM = d => ({ cook: 'musica', xp: 'day', me: d.night ? 'skyn' : 'sky', du: 'due', sy: d.stories.find(x => x.name === d.storyName)?.fam });
const gone = { me: d => !d.meteo, du: d => !d.dueNow, sy: d => !d.stories.some(x => x.name === d.storyName) };
// '' se il suo dato non c'è più (l'ultima scadenza chiusa da qui): la schermata si chiude.
export const tileCardHtml = (k, d, x) => gone[k]?.(d) ? '' : shell(FAM(d)[k], NAME[k](d), PAGE[k](d, x));
