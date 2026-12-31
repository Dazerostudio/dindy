// Calcoli per Report e Risparmio: nessun accesso a rete o pagina, provati in test/analisi.test.mjs
import { MESI, conta, totale, nel, periodo, spostaPeriodo, spostaMese, piuGiorni } from './logica.js';

const mesi = (ms) => new Set(ms.filter(conta).map((m) => m.data.slice(5, 7)));

// Confronta un mese o un anno con il precedente, sempre a parita' di giorni e di mesi segnati.
export function confronta(ms, categorie, tipo, rif, oggi) {
  const intero = periodo(tipo, rif), prec = spostaPeriodo(intero, -1), p = { ...intero }, q = { ...prec };
  const inCorso = oggi >= p.da && oggi < p.a;
  if (inCorso) {
    p.a = oggi;
    const giorno = tipo === 'anno' ? `${+oggi.slice(0, 4) - 1}${oggi.slice(4)}` : `${q.da.slice(0, 7)}${oggi.slice(7)}`;
    if (giorno < q.a) q.a = giorno;
  }
  let ora = nel(ms, p).filter(conta), prima = nel(ms, q).filter(conta), esclusi = [];
  const speso = totale(ora);
  if (tipo === 'anno') {
    // Un mese senza spese vuol dire dati mancanti, non risparmio: si toglie da entrambi gli anni.
    const a = mesi(ora), b = mesi(prima), fine = +p.a.slice(5, 7);
    for (let i = 1; i <= fine; i++) { const m = String(i).padStart(2, '0'); if (!a.has(m) || !b.has(m)) esclusi.push({ mese: m, anno: (b.has(m) ? p : q).da.slice(0, 4) }); }
    const fuori = new Set(esclusi.map((e) => e.mese));
    ora = ora.filter((m) => !fuori.has(m.data.slice(5, 7))); prima = prima.filter((m) => !fuori.has(m.data.slice(5, 7)));
  }
  const somma = (l) => l.reduce((t, m) => ({ ...t, [m.categoria_id]: (t[m.categoria_id] || 0) + m.centesimi }), {});
  const a = somma(ora), b = somma(prima);
  const differenze = categorie.map((c) => ({ id: c.id, nome: c.nome, ora: a[c.id] || 0, prima: b[c.id] || 0, d: (a[c.id] || 0) - (b[c.id] || 0) })).filter((x) => Math.abs(x.d) >= 100).sort((x, y) => y.d - x.d);
  return { p: intero, prec, speso, inCorso, confrontabile: prima.length > 0 && ora.length > 0, ora: totale(ora), prima: totale(prima), differenze, esclusi };
}

export function andamento(ms, fine, n = 12) {
  const t = {};
  for (const m of ms) if (conta(m)) t[m.data.slice(0, 7)] = (t[m.data.slice(0, 7)] || 0) + m.centesimi;
  return Array.from({ length: n }, (_, i) => spostaMese(fine, i - n + 1)).map((mese) => ({ mese, centesimi: t[mese] || 0 }));
}

const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const NOMI_MESE = new RegExp(`\\b(${MESI.join('|')}|${MESI.map((m) => m.slice(0, 3)).join('|')})\\b`, 'g');
const pulita = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(NOMI_MESE, ' ').replace(/[^a-z]+/g, ' ').trim();

// Spese che tornano ogni mese (4 mesi su 6, importo simile, una volta o poco piu') e che nel mese indicato non ci sono.
export function mancanti(ms, categorie, mese, oggi) {
  const finestra = Array.from({ length: 6 }, (_, i) => spostaMese(mese, -i - 1)), dentro = new Set(finestra), gruppi = new Map(), viste = new Set();
  const attive = new Map(categorie.filter((c) => !c.archiviata).map((c) => [c.id, c]));
  for (const m of ms) {
    if (m.tipo !== 'spesa' || !attive.has(m.categoria_id)) continue;
    const quando = m.data.slice(0, 7), nota = pulita(m.nota);
    // Per svago e acquisti conta solo la singola spesa che si ripete, non la categoria intera.
    for (const k of [...(['tempo', 'acquisti'].includes(attive.get(m.categoria_id).gruppo) ? [] : [`c|${m.categoria_id}`]), ...(nota.length > 2 ? [`n|${m.categoria_id}|${nota}`] : [])]) {
      if (quando === mese) viste.add(k);
      else if (dentro.has(quando)) gruppi.set(k, [...(gruppi.get(k) || []), m]);
    }
  }
  const regolari = [...gruppi].filter(([, l]) => {
    const quali = new Set(l.map((m) => m.data.slice(0, 7))), med = mediana(l.map((m) => m.centesimi));
    return quali.size >= 4 && (quali.has(finestra[0]) || quali.has(finestra[1])) && l.length / quali.size <= 1.5 && med >= 300 && l.filter((m) => Math.abs(m.centesimi - med) <= med * 0.4).length / l.length >= 0.7;
  });
  const intere = new Set(regolari.filter(([k]) => k[0] === 'c').map(([k]) => k.split('|')[1]));
  return regolari.filter(([k]) => !viste.has(k) && (k[0] === 'c' || !intere.has(k.split('|')[1]))).map(([k, l]) => {
    const ultima = l.reduce((a, b) => (a.data > b.data ? a : b)), giorno = mediana(l.map((m) => +m.data.slice(8)));
    return { chiave: `${k}|${mese}`, nome: k[0] === 'c' ? attive.get(ultima.categoria_id).nome : ultima.nota, categoria_id: ultima.categoria_id, ultima, giorno, mese };
  }).filter((x) => mese < oggi.slice(0, 7) || +oggi.slice(8) >= x.giorno + 2);
}
// Nei primi dieci giorni si guarda anche il mese appena chiuso.
export const daRicordare = (ms, categorie, oggi) => [...(+oggi.slice(8) <= 10 ? mancanti(ms, categorie, spostaMese(oggi.slice(0, 7), -1), oggi) : []), ...mancanti(ms, categorie, oggi.slice(0, 7), oggi)];

// Quanto pesa in un anno ogni categoria su cui si puo' scegliere: niente affitto, bollette, rate o salute.
const FISSE = new Set(['Rata auto', 'Salute', 'Auto e moto']);
export function riducibili(ms, categorie, oggi) {
  const l = nel(ms, { da: piuGiorni(oggi, -364), a: oggi }).filter(conta), segnati = Math.min(12, new Set(l.map((m) => m.data.slice(0, 7))).size);
  if (segnati < 3) return [];
  return categorie.filter((c) => c.gruppo !== 'casa' || c.nome === 'Abbonamenti').filter((c) => !FISSE.has(c.nome)).map((c) => {
    const suoi = l.filter((m) => m.categoria_id === c.id), tot = totale(suoi);
    return { id: c.id, nome: c.nome, anno: Math.round((tot * 12) / segnati), volte: Math.round((suoi.length * 12) / segnati), media: suoi.length ? Math.round(tot / suoi.length) : 0 };
  }).filter((x) => x.anno >= 10000 && x.volte >= 10).sort((a, b) => b.anno - a.anno).slice(0, 8);
}
