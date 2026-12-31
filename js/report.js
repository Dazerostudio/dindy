// Schermate Report e Risparmio.
import * as L from './logica.js';
import { confronta, andamento, riducibili } from './analisi.js';
import { icona } from './icone.js';
import { dati } from './dati.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const e0 = L.euroTondo, segno = (c) => `${c > 0 ? '+' : '−'}${e0(Math.abs(c))}`;
const colore = (id) => L.GRUPPI.find((g) => g.id === dati.categorie.find((c) => c.id === id)?.gruppo)?.colore || '#DCE1EC';
const elencoMesi = (l) => l.map((m) => L.MESI[+m.mese - 1]).join(', ');

// A inizio mese il mese appena chiuso dice di piu' di due giorni di quello nuovo.
const primoRif = (tipo) => { const g = L.oggi(); return tipo === 'mese' && +g.slice(8) <= 5 ? `${L.spostaMese(g.slice(0, 7), -1)}-01` : tipo === 'anno' && g.slice(5) <= '01-15' ? `${+g.slice(0, 4) - 1}-12-31` : g; };

export function vistaReport(ui, testa) {
  ui.rep ||= { tipo: 'mese', rif: primoRif('mese') };
  const { tipo, rif } = ui.rep, oggi = L.oggi(), r = confronta(dati.movimenti, dati.categorie, tipo, rif, oggi), anno = tipo === 'anno';
  ui.rep.p = r.p;
  const nome = L.nomePeriodo(r.p), prec = L.nomePeriodo(r.prec), d = r.ora - r.prima, max = Math.max(1, ...r.differenze.map((x) => Math.abs(x.d)));
  const titolo = !r.speso ? `Nessuna spesa ${anno ? 'nel' : 'a'} ${nome.toLowerCase()}` : !r.confrontabile ? `Hai speso ${e0(r.speso)}` : Math.abs(d) < 100 ? `Hai speso come ${anno ? 'nel' : 'a'} ${prec.toLowerCase()}` : `Hai speso ${e0(Math.abs(d))} in ${d > 0 ? 'più' : 'meno'} ${anno ? 'del' : 'di'} ${prec.toLowerCase()}`;
  const sotto = !r.speso ? '' : !r.confrontabile ? `Per ${prec.toLowerCase()} non ci sono spese con cui confrontare.` : `${e0(r.ora)} contro ${e0(r.prima)}${r.inCorso ? `, contando solo fino al ${+oggi.slice(8)}${anno ? ' ' + L.MESI[+oggi.slice(5, 7) - 1] : ' del mese'}` : ''}.`;
  const fuori = r.esclusi.length && r.confrontabile ? `<p class="muto">Fuori dal confronto: ${elencoMesi(r.esclusi)}, perché in uno dei due anni non c’è niente di segnato.${r.speso !== r.ora ? ` In tutto il ${nome} hai speso ${e0(r.speso)}.` : ''}</p>` : '';
  const righe = (l) => l.map((x) => `<button class="scarto" data-a="apriCategoria" data-v="${x.id}"><span>${esc(x.nome)}</span><span class="asse" aria-hidden="true"><i style="${x.d > 0 ? 'left' : 'right'}:50%;width:${Math.max(1, (Math.abs(x.d) / max) * 50)}%" class="${x.d > 0 ? 'su' : 'giu'}"></i></span><b class="num">${segno(x.d)}</b></button>`).join('');
  const mostra = ui.rep.tutte ? r.differenze : [...r.differenze.filter((x) => x.d > 0).slice(0, 4), ...r.differenze.filter((x) => x.d < 0).slice(-4)];
  const fine = r.p.a < oggi ? r.p.a.slice(0, 7) : anno ? r.p.a.slice(0, 7) : oggi.slice(0, 7), serie = andamento(dati.movimenti, fine), alto = Math.max(1, ...serie.map((x) => x.centesimi)), pieni = serie.filter((x) => x.centesimi && x.mese !== oggi.slice(0, 7)), media = pieni.reduce((s, x) => s + x.centesimi, 0) / (pieni.length || 1);
  return `<div class="pagina" style="gap:18px">${testa('menu', 'Menu', `<div class="scelta" role="group" aria-label="Periodo">${[['mese', 'Mese'], ['anno', 'Anno']].map(([v, t]) => `<button data-a="tipoReport" data-v="${v}" aria-pressed="${tipo === v}">${t}</button>`).join('')}</div>`)}
    <div class="periodo"><button class="icona" data-a="spostaReport" data-v="-1" aria-label="Periodo precedente">${icona('indietro', 20)}</button><b>${nome}</b><button class="icona" data-a="spostaReport" data-v="1" aria-label="Periodo successivo" ${r.p.a >= oggi ? 'disabled' : ''}>${icona('avanti', 20)}</button></div>
    <div style="margin-top:-14px"><h1>${titolo}</h1><p class="muto" style="margin-top:6px">${sotto}</p>${fuori}</div>
    ${r.confrontabile && r.differenze.length ? `<section><h2>Cosa è salito e cosa è sceso</h2><div>${righe(mostra)}</div>${r.differenze.length > mostra.length ? '<button class="link" data-a="tuttoReport">Mostra tutte</button>' : ''}</section>` : ''}
    <section><h2>Mese per mese</h2><p class="muto">In media ${e0(media)} al mese</p><div class="colonne" role="img" aria-label="${serie.map((x) => `${L.nomeMese(x.mese, '')}: ${e0(x.centesimi)}`).join(', ')}">${serie.map((x) => `<button data-a="meseReport" data-v="${x.mese}" tabindex="-1" class="${x.mese >= r.p.da.slice(0, 7) && x.mese <= r.p.a.slice(0, 7) ? 'attiva' : ''}"><span>${!anno && x.mese === r.p.da.slice(0, 7) ? e0(x.centesimi) : ''}</span><i style="height:${(x.centesimi / alto) * 130}px"></i><small>${L.MESI[+x.mese.slice(5) - 1].slice(0, 1).toUpperCase()}</small></button>`).join('')}</div></section></div>`;
}

export function vistaRisparmio(ui, testa, ricordi) {
  ui.taglio ||= 20; ui.senza ||= new Set();
  const l = riducibili(dati.movimenti, dati.categorie, L.oggi()), scelte = l.filter((x) => !ui.senza.has(x.id)), meno = (x) => Math.round((x.anno * ui.taglio) / 100), tot = scelte.reduce((s, x) => s + meno(x), 0);
  const manca = ricordi.map((r) => `<div class="ricordo"><h2>Manca ${esc(r.nome)} di ${L.MESI[+r.mese.slice(5) - 1]}?</h2><p>L’ultima è di ${L.nomeGiorno(r.ultima.data).toLowerCase()}, ${L.euro(r.ultima.centesimi)}.</p><div><button class="primario" data-a="segnaMancante" data-v="${esc(r.chiave)}">Segna ora</button><button class="secondario" data-a="nonQuesta" data-v="${esc(r.chiave)}">Non questo mese</button></div></div>`).join('');
  return `<div class="pagina" style="gap:16px">${testa('menu', 'Menu')}${manca}
    ${l.length ? `<h1>${tot ? `Puoi risparmiare ${e0(tot)} in un anno` : 'Scegli dove tagliare'}</h1><p class="muto">${tot ? `Sono ${e0(tot / 12)} al mese, spendendo il ${ui.taglio}% in meno nelle voci accese qui sotto.` : 'Accendi almeno una voce qui sotto.'}</p>
    <div class="terzi" role="group" aria-label="Quanto tagliare">${[10, 20, 30].map((t) => `<button class="pasticca" data-a="taglio" data-v="${t}" aria-pressed="${ui.taglio === t}">${t}% in meno</button>`).join('')}</div>
    <div class="tagli">${l.map((x) => { const acceso = !ui.senza.has(x.id), volte = Math.max(1, Math.round((x.volte * ui.taglio) / 100)); return `<button data-a="accendi" data-v="${x.id}" role="switch" aria-checked="${acceso}"><i style="background:${colore(x.id)}">${icona(dati.categorie.find((c) => c.id === x.id).icona, 23)}</i><span><b>${esc(x.nome)}</b><span class="piccolo">${e0(x.anno)} l’anno, ${x.volte} volte da ${e0(x.media)}.${acceso ? ` Vuol dire ${volte === 1 ? 'una volta' : `${volte} volte`} in meno in un anno.` : ''}</span></span><span class="num">${acceso ? `−${e0(meno(x))}` : 'No'}</span></button>`; }).join('')}</div>
    <p class="piccolo">Calcolato sugli ultimi 12 mesi. Affitto, bollette, auto e salute restano fuori, perché lì c’è poco da scegliere.</p>` : '<h1>Risparmio</h1><p class="muto">Servono almeno tre mesi di spese per darti dei consigli.</p>'}</div>`;
}

export const azioniReport = (ui, disegna) => ({
  tipoReport(v) { ui.rep = { tipo: v, rif: primoRif(v) }; disegna(); },
  spostaReport(v) { ui.rep = { ...ui.rep, tutte: false, rif: L.spostaPeriodo(L.periodo(ui.rep.tipo, ui.rep.rif), +v).da }; disegna(); },
  meseReport(v) { ui.rep = { tipo: 'mese', rif: `${v}-01` }; disegna(); },
  tuttoReport() { ui.rep.tutte = true; disegna(); },
  taglio(v) { ui.taglio = +v; disegna(); },
  accendi(v) { if (ui.senza.has(v)) ui.senza.delete(v); else ui.senza.add(v); disegna(); },
});
