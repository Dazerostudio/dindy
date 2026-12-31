// Logica pura: nessun accesso a rete o pagina, provata in test/logica.test.mjs

export const GRUPPI = [
  { id: 'cura', nome: 'Spesa e cura', colore: '#7ED6A5' },
  { id: 'tempo', nome: 'Tempo libero', colore: '#FFC145' },
  { id: 'muoversi', nome: 'Muoversi', colore: '#8FB8FF' },
  { id: 'acquisti', nome: 'Acquisti', colore: '#F7A1CB' },
  { id: 'casa', nome: 'Casa e fissi', colore: '#C3ACFF' },
];

export const CATEGORIE_INIZIALI = [
  ['Alimentari', 'cura', 'carrello'], ['Cura personale', 'cura', 'forbici'], ['Salute', 'cura', 'cuore'], ['Sport', 'cura', 'sport'],
  ['Ristorante', 'tempo', 'posate'], ['Bar e caffè', 'tempo', 'tazza'], ['Aperitivi e serate', 'tempo', 'calice'], ['Sigarette', 'tempo', 'sigaretta'], ['Svago', 'tempo', 'biglietto'],
  ['Rata auto', 'muoversi', 'calendario'], ['Auto e moto', 'muoversi', 'auto'], ['Viaggi', 'muoversi', 'aereo'],
  ['Vestiti', 'acquisti', 'maglia'], ['Regali', 'acquisti', 'regalo'], ['Tecnologia', 'acquisti', 'telefono'],
  ['Affitto', 'casa', 'chiave'], ['Bollette e telefono', 'casa', 'bolletta'], ['Abbonamenti', 'casa', 'ripeti'], ['Casa', 'casa', 'casa'], ['Lavoro', 'casa', 'valigetta'],
].map(([nome, gruppo, icona], i) => ({ nome, gruppo, icona, ordine: i * 10 }));

const fmt = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const fmt0 = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
export const euro = (c) => fmt.format(c / 100) + '\u00a0€';
export const euroTondo = (c) => fmt0.format(c / 100) + '\u00a0€';

export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
export const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const oggi = (adesso = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(adesso);
const utc = (iso) => new Date(iso + 'T12:00:00Z');
export const piuGiorni = (iso, n) => { const d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const spostaMese = (mese, n) => { const [a, m] = mese.split('-').map(Number); const i = a * 12 + m - 1 + n; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`; };
export const nomeMese = (mese, annoCorrente) => { const [a, m] = mese.split('-'); return maiuscola(MESI[+m - 1]) + (a === String(annoCorrente) ? '' : ' ' + a); };
export function nomeGiorno(iso, rif = oggi()) {
  if (iso === rif) return 'Oggi';
  if (iso === piuGiorni(rif, -1)) return 'Ieri';
  const d = utc(iso);
  return `${GIORNI[d.getUTCDay()]} ${d.getUTCDate()} ${MESI[d.getUTCMonth()]}${iso.slice(0, 4) === rif.slice(0, 4) ? '' : ' ' + iso.slice(0, 4)}`;
}

// --- Importo digitato sul tastierino ---
export function premi(testo, tasto) {
  if (tasto === '⌫') return testo.length > 1 ? testo.slice(0, -1) : '0';
  if (tasto === ',') return testo.includes(',') ? testo : testo + ',';
  const [intero, dec] = testo.split(',');
  if (dec !== undefined) return dec.length < 2 ? testo + tasto : testo;
  if (intero === '0') return tasto;
  return intero.length < 6 ? testo + tasto : testo;
}
export function inCentesimi(testo) {
  const m = /^(\d+)(?:,(\d{0,2}))?$/.exec(testo);
  return m ? Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0')) : 0;
}
export const daCentesimi = (c) => `${Math.floor(c / 100)}${c % 100 ? ',' + String(c % 100).padStart(2, '0') : ''}`;

// --- Totali ---
// Le spese da rimborsare restano fuori dal totale personale.
export const conta = (m) => m.tipo === 'spesa' && !m.da_rimborsare;
export const totale = (ms) => ms.reduce((s, m) => s + (conta(m) ? m.centesimi : 0), 0);
export function perGruppo(ms, categorie) {
  const g = new Map(categorie.map((c) => [c.id, c.gruppo]));
  const t = {};
  for (const m of ms) if (conta(m) && g.has(m.categoria_id)) t[g.get(m.categoria_id)] = (t[g.get(m.categoria_id)] || 0) + m.centesimi;
  return GRUPPI.filter((x) => t[x.id]).map((x) => ({ ...x, centesimi: t[x.id] })).sort((a, b) => b.centesimi - a.centesimi);
}
export const percento = (parte, tot) => { const p = (parte / tot) * 100; return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`; };
export function piuUsate(ms, categorie, dal) {
  const n = {};
  for (const m of ms) if (m.tipo === 'spesa' && m.data >= dal) n[m.categoria_id] = (n[m.categoria_id] || 0) + 1;
  return categorie.filter((c) => !c.archiviata).sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0) || a.ordine - b.ordine);
}
// --- Pagamenti automatici ---
export const daSistemare = (m) => m.tipo === 'spesa' && !m.categoria_id;
const COMUNI = new Set(['italia', 'italy', 'spa', 'srl', 'srls', 'snc', 'sas', 'societa', 'bar', 'ristorante', 'negozio', 'store', 'shop', 'services', 'service', 'pagamento']);
const parole = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((p) => p.length > 3 && !COMUNI.has(p));
// Propone la categoria usata piu' spesso per spese che nominano lo stesso negozio.
export function suggerisci(m, ms, categorie) {
  const p = new Set(parole(`${m.negozio || ''} ${m.nota}`)), n = {};
  if (!p.size) return null;
  for (const x of ms) if (x.id !== m.id && x.tipo === 'spesa' && x.categoria_id && parole(x.nota).some((q) => p.has(q))) n[x.categoria_id] = (n[x.categoria_id] || 0) + 1;
  return categorie.filter((c) => !c.archiviata && n[c.id]).sort((a, b) => n[b.id] - n[a.id])[0]?.id || null;
}
export const ora = (iso) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const cerca = (ms, testo, nomeCat) => {
  const pulisci = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const parole = pulisci(testo).split(/\s+/).filter(Boolean);
  return ms.filter((m) => { const dove = pulisci(`${m.nota} ${nomeCat(m.categoria_id)} ${daCentesimi(m.centesimi)} ${fmt.format(m.centesimi / 100)}`); return parole.every((p) => dove.includes(p)); });
};

// --- Riquadri della home: area proporzionale, con un minimo perche' restino leggibili ---
export function riquadri(voci, w, h) {
  if (!voci.length) return [];
  const tot = voci.reduce((s, v) => s + v.centesimi, 0);
  const pesi = voci.map((v) => ({ v, p: Math.max(v.centesimi / tot, 0.075) }));
  const out = [];
  (function dividi(l, x, y, w, h) {
    if (l.length === 1) { out.push({ ...l[0].v, x, y, w, h }); return; }
    const s = l.reduce((t, i) => t + i.p, 0);
    let k = 1, acc = l[0].p;
    while (k < l.length - 1 && Math.abs(acc + l[k].p - s / 2) < Math.abs(acc - s / 2)) acc += l[k++].p;
    const q = acc / s;
    if (w >= h) { dividi(l.slice(0, k), x, y, w * q, h); dividi(l.slice(k), x + w * q, y, w * (1 - q), h); }
    else { dividi(l.slice(0, k), x, y, w, h * q); dividi(l.slice(k), x, y + h * q, w, h * (1 - q)); }
  })(pesi, 0, 0, w, h);
  return out;
}

// --- Importazione da Monefy ---
export function leggiCsv(testo) {
  const righe = []; let riga = [], campo = '', dentro = false;
  const t = testo.replace(/^\ufeff/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else dentro = false; } else campo += c; }
    else if (c === '"') dentro = true;
    else if (c === ',') { riga.push(campo); campo = ''; }
    else if (c === '\n') { riga.push(campo.replace(/\r$/, '')); righe.push(riga); riga = []; campo = ''; }
    else campo += c;
  }
  if (campo || riga.length) { riga.push(campo.replace(/\r$/, '')); righe.push(riga); }
  return righe.filter((r) => r.length > 1);
}

const INGLESE = { Food: 'Alimentari', 'Eating out': 'Ristorante', Entertainment: 'Intrattenimento', Car: 'Auto', Toiletry: 'Igiene', Gifts: 'Regali', Clothes: 'Abbigliamento', Communications: 'Comunicazioni', House: 'Casa', Bills: 'Bollette', Health: 'Salute', Sports: 'Sport' };

export function classifica(categoria, descrizione) {
  const c = INGLESE[categoria] || categoria;
  const n = descrizione.trim().toLowerCase();
  const h = (re) => re.test(n);
  if (h(/sigarett|tabacc/)) return 'Sigarette';
  if (h(/rata (auto|macchina)/)) return 'Rata auto';
  if (h(/affitto/)) return 'Affitto';
  if (h(/chat ?gpt|openai|adobe|ufficio/)) return 'Lavoro';
  if (h(/bolletta|internet casa|vodafone|iliad|\btim\b/)) return 'Bollette e telefono';
  if (h(/spotify|disney|netflix|now tv|icloud|amazon prime/)) return 'Abbonamenti';
  if (c === 'Viaggi') return 'Viaggi';
  if (c === 'Taxi') return 'Viaggi';
  if (c === 'Abbonamenti') return 'Abbonamenti';
  if (c === 'Ristorante') return 'Ristorante';
  if (c === 'Intrattenimento') {
    if (h(/aperi|gin ?tonic|cocktail|drink/)) return 'Aperitivi e serate';
    if (h(/caff|colaz|\bbar\b/)) return 'Bar e caffè';
    if (h(/\bcena\b|\bpranzo\b/)) return 'Ristorante';
    return 'Svago';
  }
  return { Igiene: 'Cura personale', Auto: 'Auto e moto', Abbigliamento: 'Vestiti', Comunicazioni: 'Tecnologia', Bollette: 'Bollette e telefono', Alimentari: 'Alimentari', Regali: 'Regali', Salute: 'Salute', Casa: 'Casa', Sport: 'Sport' }[c] || 'Svago';
}

export function daMonefy(testo) {
  const [testa, ...righe] = leggiCsv(testo);
  if (!testa || testa[0] !== 'date' || !['category', 'categoria'].includes(testa[2]) || testa[3] !== 'amount') throw new Error('Questo file non sembra un export di Monefy.');
  // Con l'intestazione "categoria" i nomi sono gia' quelli di Dindy e si usano cosi' come sono.
  const pronta = testa[2] === 'categoria', nomi = new Set(CATEGORIE_INIZIALI.map((c) => c.nome));
  const viste = {};
  return righe.map((r, i) => {
    const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r[0]);
    const valore = Number(r[3]);
    const cent = Math.round(Math.abs(valore) * 100);
    if (!d || !cent) throw new Error(`Riga ${i + 2}: data o importo non leggibile.`);
    const data = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
    const nota = (r[7] || '').trim().replace(/\s+/g, ' ').slice(0, 300);
    // La chiave rende ripetibile l'import: stessa riga, stessa chiave; i doppioni veri nello stesso giorno sono numerati.
    const base = ['monefy', data, r[2], valore, nota].join('|');
    viste[base] = (viste[base] || 0) + 1;
    const entrata = valore > 0;
    return { data, centesimi: cent, tipo: entrata ? 'entrata' : 'spesa', categoria: entrata ? null : pronta && nomi.has(r[2]) ? r[2] : classifica(r[2], nota), nota: maiuscola(nota), origine: 'monefy', chiave_import: `${base}|${viste[base]}` };
  });
}

export function inCsv(ms, nomeCat) {
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const testa = 'data;tipo;categoria;importo;nota;conto;da rimborsare;rimborsata il';
  return '\ufeff' + [testa, ...ms.map((m) => [m.data, m.tipo, q(nomeCat(m.categoria_id)), (m.centesimi / 100).toFixed(2).replace('.', ','), q(m.nota), m.conto || '', m.da_rimborsare ? 'si' : '', m.rimborsata_il || ''].join(';'))].join('\r\n');
}
