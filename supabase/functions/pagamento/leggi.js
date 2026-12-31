// Legge cio' che arriva da Comandi Rapidi o dalle ricevute PayPal. Nessun accesso a rete: provato in test/pagamento.test.mjs
export function leggiImporto(v) {
  const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '');
  const m = /\d[\d.,'’]*/.exec(s);
  if (!m) return null;
  let n = m[0].replace(/['’]/g, '').replace(/[.,]+$/, '');
  const dec = /[.,](\d{1,2})$/.exec(n);
  n = dec ? n.slice(0, dec.index).replace(/[.,]/g, '') + '.' + dec[1] : n.replace(/[.,]/g, '');
  const centesimi = Math.round(Number(n) * 100);
  if (!(centesimi > 0 && centesimi < 100000000)) return null;
  const resto = (s.slice(0, m.index) + s.slice(m.index + m[0].length)).replace(/euro|eur|€|[+-]/gi, '');
  return { centesimi, negativo: /^[-−(]/.test(s) || /[-−]\d/.test(s), valuta: resto.slice(0, 6) };
}
export function nomeLeggibile(v) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s&./'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
}
export const oggi = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export function leggiPagamento(corpo, adesso = new Date()) {
  // I nomi dei campi li scrive a mano una persona: maiuscole e spazi non contano.
  const c = Object.fromEntries(Object.entries(corpo || {}).map(([k, v]) => [k.trim().toLowerCase(), v]));
  const importo = leggiImporto(c.importo), negozio = String(c.negozio ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const buona = /^\d{4}-\d{2}-\d{2}$/.test(c.data || '') && !Number.isNaN(Date.parse(c.data));
  const straniera = !!importo?.valuta;
  let nome = nomeLeggibile(negozio);
  if (straniera) nome = `${nome || 'Pagamento'}, da convertire: era in ${importo.valuta}`;
  return { centesimi: importo?.centesimi ?? null, storno: !!importo?.negativo, negozio, nome, straniera, controlla: straniera || c.controlla === true, data: buona ? c.data : oggi(adesso), chiave: c.id ? String(c.id).slice(0, 200) : null };
}
