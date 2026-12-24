// Icone dei tipi di posto (Mappa): le stesse nella legenda e dentro gli esagoni. Solo tracciati, così vanno sia in SVG sia sul canvas.
// { d } pieno (evenodd), { d, w } tratto largo w.
import { ICONS } from './art.js';

const solid = k => ICONS[k].add.map(d => ({ d }));
export const PLACE_ICONS = {
  persone: solid('persone'),
  spesa: [{ d: 'M2 3h3l2.2 11.5a2 2 0 0 0 2 1.5h8.2a2 2 0 0 0 2-1.5L21.500 7H7', w: 2.4 }, { d: 'M8.100 20a1.900 1.900 0 1 0 3.800 0a1.900 1.900 0 1 0-3.800 0ZM15.100 20a1.900 1.900 0 1 0 3.800 0a1.900 1.900 0 1 0-3.800 0Z' }],
  palestra: [{ d: 'M8 12h8', w: 3 }, { d: 'M6.500 5h1A1.500 1.500 0 0 1 9 6.500v11A1.500 1.500 0 0 1 7.500 19h-1A1.500 1.500 0 0 1 5 17.500v-11A1.500 1.500 0 0 1 6.500 5ZM16.500 5h1A1.500 1.500 0 0 1 19 6.500v11a1.500 1.500 0 0 1-1.500 1.500h-1a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 16.500 5ZM1.500 8.500h2.500v7H1.500ZM20 8.500h2.500v7H20Z' }],
  ristoranti: [{ d: 'M7 2v7M4 2v5a3 3 0 0 0 6 0V2M7 10v12', w: 2.2 }, { d: 'M18 2c-3 1-4 5-4 11h3v9h2V2Z' }],
  tgtg: [{ d: 'M4 8h16l-1.300 13a1 1 0 0 1-1 1H6.300a1 1 0 0 1-1-1Z' }, { d: 'M8.500 9V6.500a3.500 3.500 0 0 1 7 0V9', w: 2 }],
  lavoro: [{ d: 'M6 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 17h18a1.500 1.500 0 0 1 0 3H3a1.500 1.500 0 0 1 0-3Z' }],
  svago: [{ d: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM12 7.500a4.500 4.500 0 1 1 0 9a4.500 4.500 0 1 1 0-9Z' }, { d: 'M10.200 12a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0Z' }]
};
export const HOME_ICON = [{ d: 'M12 3 21.500 11H19v9.500h-5V14.500h-4v6H5V11H2.500Z' }];
export const BIKE_ICON = [{ d: 'M2 16a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0ZM14.600 16a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0ZM5.700 16 9 8.500h6.800l2.500 7.500M9 8.500l3.300 7.500 3.500-7.500M7.500 8.500h3M15 5.500h2.500', w: 1.9 }];
export const HERE_ICON = [{ d: 'M20.500 3.500 3 10.800l7.300 2.900 2.900 7.300Z' }];

export const pathSvg = (parts, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${parts.map(p => p.w ? `<path d="${p.d}" fill="none" stroke="currentColor" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path fill-rule="evenodd" d="${p.d}"/>`).join('')}</svg>`;
