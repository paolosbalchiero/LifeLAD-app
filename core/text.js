// Testi ricavati con regole sulle parole, senza AI (docs/design.md, pulizia dell'Agenda, 21/12).

// Titolo senza date e orari già mostrati: dentro le parentesi si tolgono i pezzi fatti di soli numeri.
// "Treno per Fungopoli (Diretto 100, 22/12 19:34)" → "Treno per Fungopoli (Diretto 100)".
export const bareTitle = t => String(t ?? '').replace(/\s*\(([^)]*)\)/g, (all, inner) => {
  const keep = inner.split(',').map(x => x.trim()).filter(x => x && !/^[\d\s/:.–-]+$/.test(x));
  return keep.length ? ` (${keep.join(', ')})` : '';
}).trim();

// La stessa conversazione nell'app Gmail dell'iPhone, dove l'indirizzo web apre solo la posta in arrivo (provato da Pol
// sull'iPhone il 28/12/2026). Google non documenta questo formato. Senza casella o conversazione: null, resta il link web.
export const gmailApp = u => {
  let url;
  try { url = new URL(u); } catch { return null; }
  if (url.hostname !== 'mail.google.com') return null;
  const who = url.searchParams.get('authuser'), last = decodeURIComponent(url.hash).split('/').pop().split('|')[0];
  const dec = last.match(/^thread-f:(\d+)$/)?.[1] ?? (/^[0-9a-f]{16}$/.test(last) ? String(BigInt(`0x${last}`)) : null);
  return dec && who?.includes('@') ? `googlegmail://conversation/?conversationID=thread-f:${dec}&account=${encodeURIComponent(who).replace('%40', '@')}` : null;
};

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
