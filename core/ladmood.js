// Cosa fa il Lad in Oggi (Pol, 28/12/2026). Di base è neutro. Vince l'ultima cosa aperta: la schermata di una tessera, poi la
// nuvoletta aperta toccando la linea del giorno (quella che si apre da sola non conta). Senza niente di aperto indossa
// l'accessorio dell'impegno in corso o del timer acceso; finito quello torna neutro.
import { FAMILY, missionContact } from './rules.js';

const CARD = { xp: 'giornata', bo: 'sonno', st: 'passi', tr: 'allenamento', du: 'scadenze' };

// Meteo: ombrello se piove o sta per piovere, occhiali col sole, la luna di notte, altrimenti la nuvola.
export const skyMood = (w, night) => !w ? { mood: null }
  : w.code >= 51 || w.rain >= 60 ? { mood: 'pioggia' } : w.code >= 2 ? { mood: 'nuvole' } : night ? { mood: 'cielo', arg: true } : { mood: 'sole' };

export const ladMood = ({ card = null, sel = null, line = null, shown = line, missions = {}, energy = null, story = null, meteo = null, night = false }) => {
  const fam = id => FAMILY[missionContact(missions[id] || {})] || null, of = c => FAMILY[c] || null;
  if (card) return card === 'en' ? { mood: 'energia', arg: energy ?? 3 } : card === 'sy' ? { mood: story } : card === 'me' ? skyMood(meteo, night) : { mood: CARD[card] || null };
  if (sel && !sel.auto) {
    const is = k => String(k.entry) === String(sel.id);
    const mood = sel.k === 's' ? 'cielo' : sel.k === 'w' ? of(shown?.work.find(is)?.c) : sel.k === 't' ? (k => k && (fam(k.id) || of(k.contact)))(shown?.ticks.find(is))
      : fam(sel.k === 'tm' ? shown?.timer?.id : sel.id);
    if (mood) return sel.k === 's' ? { mood, arg: night } : { mood };
  }
  const live = line?.events.filter(e => e.start <= line.nowMin && line.nowMin < e.end).at(-1);
  const mood = fam(live?.id) || fam(line?.timer?.id);
  return mood ? { mood, rest: true } : { mood: null };
};
