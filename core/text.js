// Testi ricavati con regole sulle parole, senza AI (docs/design.md, pulizia dell'Agenda, 21/12).

// Titolo senza date e orari già mostrati: dentro le parentesi si tolgono i pezzi fatti di soli numeri.
// "Treno per Fungopoli (Diretto 100, 22/12 19:34)" → "Treno per Fungopoli (Diretto 100)".
export const bareTitle = t => String(t ?? '').replace(/\s*\(([^)]*)\)/g, (all, inner) => {
  const keep = inner.split(',').map(x => x.trim()).filter(x => x && !/^[\d\s/:.–-]+$/.test(x));
  return keep.length ? ` (${keep.join(', ')})` : '';
}).trim();

// Nome di un link dal suo indirizzo: il servizio, non la descrizione.
export const linkName = u => {
  let url;
  try { url = new URL(u); } catch { return ''; }
  const h = url.hostname.replace(/^www\./, '');
  const path = url.pathname;
  if (h === 'mail.google.com') return 'Mail';
  if (h === 'calendar.google.com' || (h === 'google.com' && path.startsWith('/calendar'))) return 'Calendario';
  if (h.startsWith('maps.') || path.startsWith('/maps') || h === 'goo.gl' && path.startsWith('/maps')) return 'Mappa';
  if (h === 'docs.google.com') return 'Documento';
  if (h === 'drive.google.com') return 'Drive';
  const parts = h.split('.');
  const name = parts.length > 1 ? parts[parts.length - 2] : parts[0];
  return name.replace(/^\p{L}/u, c => c.toUpperCase());
};
