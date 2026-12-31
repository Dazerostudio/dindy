import * as L from './logica.js';
import { icona, SCEGLIBILI } from './icone.js';
import { sb, dati, apri, chiudi, sincronizza, salva, elimina, salvaCategoria, importa } from './dati.js';
import { vistaAccesso, inviaAccesso } from './accesso.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colore = (g) => L.GRUPPI.find((x) => x.id === g)?.colore || '#DCE1EC';
const cat = (id) => dati.categorie.find((c) => c.id === id);
const nomeCat = (id) => cat(id)?.nome || '';
const ui = { vista: 'accesso', modo: 'entra', mese: L.oggi().slice(0, 7), gruppo: null, cerca: '', limite: 80, b: null, tutte: false, errore: '', occupato: false, attesa: false, c: null, messaggio: '' };

let timerAvviso;
function avviso(testo, azione, fai) {
  clearTimeout(timerAvviso);
  $('#avviso').innerHTML = `<div><span>${esc(testo)}</span>${azione ? `<button type="button">${esc(azione)}</button>` : ''}</div>`;
  if (azione) $('#avviso button').onclick = () => { $('#avviso').innerHTML = ''; fai(); };
  timerAvviso = setTimeout(() => { $('#avviso').innerHTML = ''; }, azione ? 7000 : 4000);
}

function vai(vista, extra = {}) {
  Object.assign(ui, { errore: '', messaggio: '' }, extra, { vista });
  history.pushState({ vista }, '');
  disegna(); window.scrollTo(0, 0);
}
const testa = (dove, testo, destra = '') => `<div class="testa"><button class="link" data-a="vai" data-v="${dove}">${icona('indietro', 22)}${testo}</button>${destra}</div>`;

// --- Schermate ---
const viste = {
  accesso: () => vistaAccesso(ui, esc),

  home() {
    const anno = L.oggi().slice(0, 4), qui = L.oggi().slice(0, 7);
    const nel = (m) => dati.movimenti.filter((x) => x.data.startsWith(m));
    const mese = nel(ui.mese), prima = L.spostaMese(ui.mese, -1), totPrima = L.totale(nel(prima));
    const rapide = L.piuUsate(dati.movimenti, dati.categorie, L.piuGiorni(L.oggi(), -90)).slice(0, 4);
    return `<div class="pagina" style="padding-bottom:12px;gap:12px">
      <div class="testa"><div style="display:flex;align-items:center;margin-left:-12px"><button class="icona" data-a="mese" data-v="-1" aria-label="Mese precedente">${icona('indietro', 20)}</button><b style="font-weight:600">${L.nomeMese(ui.mese, anno)}</b><button class="icona" data-a="mese" data-v="1" aria-label="Mese successivo" ${ui.mese >= qui ? 'disabled' : ''}>${icona('avanti', 20)}</button></div>
        <div style="display:flex;align-items:center;gap:6px;margin-right:-10px"><button class="link" data-a="movimenti">Movimenti</button><button class="icona" data-a="vai" data-v="impostazioni" aria-label="Impostazioni">${icona('opzioni', 22)}</button></div></div>
      <div><h1 class="totale">${L.euro(L.totale(mese))}</h1><p class="muto">${totPrima ? `${L.nomeMese(prima, anno)} si era chiuso a ${L.euro(totPrima)}` : 'Speso in questo mese'}${ui.attesa ? '. In attesa di rete' : ''}</p></div>
      ${strisciaRimborsi()}
      ${L.totale(mese) ? '<div class="mappa" id="mappa"></div>' : dati.pronti ? `<div class="vuoto"><h2>${dati.movimenti.length ? 'Nessuna spesa in questo mese' : 'Qui vedrai dove vanno i soldi'}</h2><p class="muto">${dati.movimenti.length ? 'Tocca Aggiungi spesa per segnare la prima.' : 'Aggiungi una spesa oppure importa lo storico da Monefy.'}</p>${dati.movimenti.length ? '' : '<button class="secondario" data-a="vai" data-v="impostazioni">Importa lo storico</button>'}</div>` : '<div class="vuoto"><p class="muto">Carico le tue spese…</p></div>'}
    </div>
    <div class="fascia"><button class="grande" data-a="nuova">${icona('piu', 28)}Aggiungi spesa</button><div class="griglia">${rapide.map((c) => cella(c, false, 'nuova')).join('')}</div></div>`;
  },

  modifica() {
    const b = ui.b, usate = L.piuUsate(dati.movimenti, dati.categorie, L.piuGiorni(L.oggi(), -90));
    let mostra = ui.tutte ? dati.categorie.filter((c) => !c.archiviata || c.id === b.categoria_id) : usate.slice(0, 7);
    if (!ui.tutte && b.categoria_id && !mostra.some((c) => c.id === b.categoria_id) && cat(b.categoria_id)) mostra = [cat(b.categoria_id), ...mostra.slice(0, 6)];
    const spesa = b.tipo === 'spesa', cent = L.inCentesimi(b.testo);
    const pronta = cent > 0 && (!spesa || b.categoria_id);
    const dice = !cent ? 'Scrivi l’importo' : !pronta ? 'Scegli una categoria' : spesa ? `Salva in ${nomeCat(b.categoria_id)}` : 'Salva entrata';
    return `<div class="pagina"><div class="testa"><button class="link" data-a="annulla">Annulla</button><div class="scelta" role="group" aria-label="Tipo">${[['spesa', 'Spesa'], ['entrata', 'Entrata']].map(([v, t]) => `<button data-a="tipo" data-v="${v}" aria-pressed="${b.tipo === v}">${t}</button>`).join('')}</div></div>
      <div class="num importo" aria-live="polite" aria-label="Importo ${esc(b.testo)} euro">${esc(b.testo)} €</div>
      <div class="fila"><label class="pasticca">${esc(L.nomeGiorno(b.data))}<input type="date" data-c="data" aria-label="Data" value="${b.data}" max="${L.piuGiorni(L.oggi(), 366)}"></label>
        <button class="pasticca" data-a="conto">${b.conto === 'contanti' ? 'Contanti' : 'Carta'}</button>
        ${spesa ? `<button class="pasticca" data-a="rimborso" aria-pressed="${b.da_rimborsare}">Da rimborsare</button>` : ''}</div>
      <input class="campo" data-c="nota" aria-label="Nota" placeholder="${spesa ? 'Dove o cosa (facoltativo)' : 'Da chi (facoltativo)'}" maxlength="300" enterkeyhint="done" autocomplete="off" value="${esc(b.nota)}">
      ${spesa ? `<div class="griglia">${mostra.map((c) => cella(c, c.id === b.categoria_id, 'categoria')).join('')}${ui.tutte ? '' : `<button class="cella" style="background:#DCE1EC" data-a="tutte">${icona('altro', 22)}Altre</button>`}</div>` : ''}
      <div class="tasti">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((t) => `<button data-a="tasto" data-v="${t}" aria-label="${t === '⌫' ? 'Cancella' : t === ',' ? 'Virgola' : t}">${t === '⌫' ? icona('cancella', 26) : t}</button>`).join('')}</div>
      <button class="primario" data-a="salva" ${pronta ? '' : 'disabled'}>${esc(dice)}</button>${b.id ? '<button class="pericolo" data-a="elimina">Elimina</button>' : ''}</div>`;
  },

  movimenti() {
    return `<div class="pagina">${testa('home', L.nomeMese(ui.mese, L.oggi().slice(0, 4)))}<h1>Movimenti</h1>
      <input class="campo" type="search" data-c="cerca" aria-label="Cerca nei movimenti" placeholder="Cerca negozio, nota o importo" value="${esc(ui.cerca)}">
      <div class="fila">${[[null, 'Tutti'], ...L.GRUPPI.map((g) => [g.id, g.nome])].map(([v, t]) => `<button class="pasticca" data-a="filtro" data-v="${v || ''}" aria-pressed="${ui.gruppo === v}">${t}</button>`).join('')}</div>
      ${strisciaRimborsi()}<div class="elenco" id="elenco" style="flex:1">${elenco()}</div><button class="primario" data-a="nuova">${icona('piu', 22)}Aggiungi spesa</button></div>`;
  },

  rimborsi() {
    const tutte = dati.movimenti.filter((m) => m.tipo === 'spesa' && m.da_rimborsare), da = tutte.filter((m) => !m.rimborsata_il), fatte = tutte.filter((m) => m.rimborsata_il);
    return `<div class="pagina" style="gap:22px">${testa('home', 'Home')}<div><p style="font-size:20px;font-weight:600">Da farti rimborsare</p><h1 class="importo">${L.euro(da.reduce((s, m) => s + m.centesimi, 0))}</h1><p class="muto">Queste spese non entrano nel tuo totale</p></div>
      <div>${da.map((m) => `<div class="voce"><button class="voce" data-a="apri" data-v="${m.id}">${quadro(m)}<span class="t"><b>${esc(titolo(m))}</b><span class="piccolo">${L.euro(m.centesimi)}, ${L.nomeGiorno(m.data).toLowerCase()}</span></span></button><button class="pasticca" aria-pressed="true" data-a="rimborsata" data-v="${m.id}">Rimborsata</button></div>`).join('') || '<p class="muto">Niente in sospeso. Quando aggiungi una spesa puoi segnarla come “Da rimborsare”.</p>'}</div>
      ${fatte.length ? `<div><h2>Già rimborsate</h2>${fatte.map((m) => voce(m, `Rimborsata: ${L.nomeGiorno(m.rimborsata_il).toLowerCase()}`)).join('')}</div>` : ''}</div>`;
  },

  impostazioni() {
    return `<div class="pagina">${testa('home', 'Home')}<h1>Impostazioni</h1>
      <h2 style="margin-top:8px">Categorie</h2>${L.GRUPPI.map((g) => { const l = dati.categorie.filter((c) => c.gruppo === g.id && !c.archiviata); return `<div class="gruppo" style="background:${g.colore}"><h2>${g.nome}</h2><div class="fila">${l.map((c) => `<button class="pasticca" data-a="categoriaApri" data-v="${c.id}">${icona(c.icona, 20)}${esc(c.nome)}</button>`).join('')}</div></div>`; }).join('')}
      ${dati.categorie.some((c) => c.archiviata) ? `<div class="gruppo" style="background:var(--fondo)"><h2>Archiviate</h2><div class="fila">${dati.categorie.filter((c) => c.archiviata).map((c) => `<button class="pasticca" data-a="categoriaApri" data-v="${c.id}">${icona(c.icona, 20)}${esc(c.nome)}</button>`).join('')}</div></div>` : ''}
      <button class="primario" data-a="categoriaApri">Nuova categoria</button>
      <h2 style="margin-top:14px">I tuoi dati</h2><p class="muto">${dati.movimenti.length ? `${dati.movimenti.length.toLocaleString('it-IT', { useGrouping: 'always' })} movimenti salvati.` : 'Nessun movimento salvato.'} L’esportazione è la tua copia di sicurezza: falla ogni tanto.</p>
      <button class="secondario" data-a="esporta" ${dati.movimenti.length ? '' : 'disabled'}>Esporta tutto</button>
      <button class="secondario" data-a="scegliFile" ${ui.occupato ? 'disabled' : ''}>${ui.occupato ? 'Importo le spese…' : 'Importa lo storico'}</button><input id="file" type="file" accept=".csv,text/csv,text/plain" multiple hidden>
      ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}${ui.messaggio ? `<p role="status">${esc(ui.messaggio)}</p>` : ''}
      <button class="pericolo" data-a="esci">Esci da ${esc(dati.utente?.email)}</button></div>`;
  },

  categoria() {
    const c = ui.c;
    return `<div class="pagina">${testa('impostazioni', 'Impostazioni')}<h1>${c.id ? 'Modifica categoria' : 'Nuova categoria'}</h1><form class="modulo" data-f="categoria">
      <label class="etichetta">Nome<input class="campo" name="nome" data-c="nomeCategoria" maxlength="40" required autocomplete="off" value="${esc(c.nome)}"></label>
      <div class="etichetta">Gruppo<div class="fila">${L.GRUPPI.map((g) => `<button type="button" class="pasticca" data-a="gruppoCategoria" data-v="${g.id}" aria-pressed="${c.gruppo === g.id}">${g.nome}</button>`).join('')}</div></div>
      <div class="etichetta">Icona<div class="griglia">${[...new Set([c.icona, ...SCEGLIBILI])].map((n) => `<button type="button" class="cella" style="background:${colore(c.gruppo)}" data-a="iconaCategoria" data-v="${n}" aria-label="Icona ${n}" aria-pressed="${c.icona === n}">${icona(n, 26)}</button>`).join('')}</div></div>
      ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}<button class="primario" ${ui.occupato ? 'disabled' : ''}>Salva categoria</button></form>
      ${c.id ? `<button class="pericolo" data-a="archivia">${c.archiviata ? 'Ripristina' : 'Archivia'}</button><p class="piccolo">Archiviandola non la vedrai più quando aggiungi una spesa. Le spese già segnate restano.</p>` : ''}</div>`;
  },
};

const cella = (c, attiva, azione) => `<button class="cella" style="background:${colore(c.gruppo)}" data-a="${azione}" data-v="${c.id}" ${azione === 'categoria' ? `aria-pressed="${attiva}"` : ''}>${icona(c.icona, 22)}<span>${esc(c.nome)}</span></button>`;
const titolo = (m) => m.nota || nomeCat(m.categoria_id) || 'Entrata';
const quadro = (m) => { const c = cat(m.categoria_id); return `<span class="q" style="background:${m.tipo === 'entrata' ? '#DDF3E6' : colore(c?.gruppo)}">${icona(m.tipo === 'entrata' ? 'giu' : c?.icona, 23)}</span>`; };
const voce = (m, sotto) => `<button class="voce" data-a="apri" data-v="${m.id}">${quadro(m)}<span class="t"><b>${esc(titolo(m))}</b><span class="piccolo">${esc(sotto || (m.tipo === 'entrata' ? 'Entrata' : nomeCat(m.categoria_id)) + (m.da_rimborsare ? (m.rimborsata_il ? ', rimborsata' : ', da rimborsare') : ''))}</span></span><span class="num">${m.tipo === 'entrata' ? '+' : ''}${L.euro(m.centesimi)}</span></button>`;
function strisciaRimborsi() {
  const da = dati.movimenti.filter((m) => m.tipo === 'spesa' && m.da_rimborsare && !m.rimborsata_il);
  return da.length ? `<button class="striscia" data-a="vai" data-v="rimborsi"><span><b>Da farti rimborsare, ${L.euro(da.reduce((s, m) => s + m.centesimi, 0))}</b><span class="piccolo">${da.length === 1 ? '1 spesa' : da.length + ' spese'}</span></span><span class="link">Apri</span></button>` : '';
}
function elenco() {
  // Cercando si guarda tutto lo storico, altrimenti solo il mese scelto.
  let l = ui.cerca.trim() ? L.cerca(dati.movimenti, ui.cerca, nomeCat) : dati.movimenti.filter((m) => m.data.startsWith(ui.mese));
  if (ui.gruppo) l = l.filter((m) => cat(m.categoria_id)?.gruppo === ui.gruppo);
  if (!l.length) return `<p class="muto">${ui.cerca.trim() ? 'Nessun risultato. Prova con una parola più corta.' : 'Nessun movimento qui.'}</p>`;
  const giorni = new Map();
  for (const m of l.slice(0, ui.limite)) giorni.set(m.data, [...(giorni.get(m.data) || []), m]);
  const capo = ui.cerca.trim() || ui.gruppo ? `<p class="muto">${l.length === 1 ? '1 movimento' : l.length.toLocaleString('it-IT') + ' movimenti'}, ${L.euro(L.totale(l))}</p>` : '';
  return capo + [...giorni].map(([g, ms]) => `<div class="giorno"><div><h3>${L.nomeGiorno(g)}</h3>${L.totale(ms) ? `<span>${L.euro(L.totale(ms))}</span>` : ''}</div>${ms.map((m) => voce(m)).join('')}</div>`).join('') + (l.length > ui.limite ? '<button class="secondario" data-a="altri">Mostra altri</button>' : '');
}
function disegnaMappa() {
  const el = $('#mappa'); if (!el) return;
  const w = el.clientWidth, h = el.clientHeight, ms = dati.movimenti.filter((m) => m.data.startsWith(ui.mese));
  el.innerHTML = L.riquadri(L.perGruppo(ms, dati.categorie), w, h).map((r) => {
    const f = Math.max(17, Math.min(36, Math.sqrt(r.w * r.h) / 6)), prima = L.piuUsate(ms.filter((m) => cat(m.categoria_id)?.gruppo === r.id), dati.categorie.filter((c) => c.gruppo === r.id), '0')[0];
    return `<button data-a="gruppoHome" data-v="${r.id}" style="left:${r.x}px;top:${r.y}px;width:${r.w + (r.x + r.w >= w - 1 ? 4 : 0)}px;height:${r.h + (r.y + r.h >= h - 1 ? 4 : 0)}px;background:${r.colore}">${r.h > 100 && prima ? icona(prima.icona, 24) : ''}<span><span class="n">${r.nome}</span><span class="num" style="font-size:${f}px">${L.euroTondo(r.centesimi)}</span></span></button>`;
  }).join('');
}

function disegna() {
  if (!dati.utente && ui.vista !== 'accesso') ui.vista = 'accesso';
  $('#app').innerHTML = viste[ui.vista]();
  if (ui.vista === 'home') disegnaMappa();
}
const nuovaBozza = (categoria_id = null) => ({ id: null, testo: '0', fresca: true, tipo: 'spesa', data: L.oggi(), conto: ui.conto || 'carta', nota: '', da_rimborsare: false, rimborsata_il: null, categoria_id });

async function sinc(p = sincronizza()) {
  const e = (await p) || {};
  ui.attesa = !!e.inAttesa;
  if (e.errore) { avviso(e.errore); return sinc(); }
  // Non si ridisegna sotto le dita di chi sta scrivendo.
  if (['home', 'rimborsi'].includes(ui.vista)) disegna();
  else if (ui.vista === 'movimenti') $('#elenco').innerHTML = elenco();
}

const azioni = {
  vai: (v) => vai(v),
  modo(v) { ui.email = $('[name=email]')?.value; Object.assign(ui, { modo: v, errore: '', messaggio: '' }); disegna(); },
  mese(v) { ui.mese = L.spostaMese(ui.mese, +v); disegna(); },
  movimenti: () => vai('movimenti', { gruppo: null, cerca: '', limite: 80 }),
  gruppoHome: (v) => vai('movimenti', { gruppo: v, cerca: '', limite: 80 }),
  filtro(v) { ui.gruppo = v || null; ui.limite = 80; disegna(); },
  altri() { ui.limite += 200; $('#elenco').innerHTML = elenco(); },
  nuova: (v) => vai('modifica', { b: nuovaBozza(v || null), tutte: false, da: ui.vista }),
  apri(v) { const m = dati.movimenti.find((x) => x.id === v); if (m) vai('modifica', { b: { ...m, testo: L.daCentesimi(m.centesimi), fresca: true }, tutte: false, da: ui.vista }); },
  annulla: () => vai(ui.da || 'home'),
  tipo(v) { ui.b.tipo = v; disegna(); },
  tasto(v) { ui.b.testo = L.premi(ui.b.fresca && v !== '⌫' ? '0' : ui.b.testo, v); ui.b.fresca = false; disegna(); },
  conto() { ui.b.conto = ui.conto = ui.b.conto === 'contanti' ? 'carta' : 'contanti'; disegna(); },
  rimborso() { ui.b.da_rimborsare = !ui.b.da_rimborsare; disegna(); },
  categoria(v) { ui.b.categoria_id = v; ui.tutte = false; disegna(); },
  tutte() { ui.tutte = true; disegna(); },
  salva() {
    const b = ui.b, spesa = b.tipo === 'spesa', centesimi = L.inCentesimi(b.testo);
    if (!centesimi || (spesa && !b.categoria_id)) return;
    const rimb = spesa && b.da_rimborsare;
    const m = { id: b.id || crypto.randomUUID(), data: b.data, centesimi, tipo: b.tipo, categoria_id: spesa ? b.categoria_id : null, nota: b.nota.trim(), conto: b.conto || null, origine: b.origine || 'manuale', da_rimborsare: rimb, rimborsata_il: rimb ? b.rimborsata_il : null };
    const p = salva(m);
    vai(ui.da || 'home');
    avviso(`${L.euro(centesimi)} ${spesa ? 'in ' + nomeCat(m.categoria_id) : 'di entrata'}`, b.id ? null : 'Annulla', () => { sinc(elimina(m.id)); disegna(); });
    sinc(p);
  },
  elimina() { const m = dati.movimenti.find((x) => x.id === ui.b.id); const p = elimina(m.id); vai(ui.da || 'home'); avviso('Movimento eliminato', 'Annulla', () => { sinc(salva(m)); disegna(); }); sinc(p); },
  rimborsata(v) { const p = salva({ id: v, rimborsata_il: L.oggi() }); disegna(); avviso('Segnata come rimborsata', 'Annulla', () => { sinc(salva({ id: v, rimborsata_il: null })); disegna(); }); sinc(p); },
  categoriaApri: (v) => vai('categoria', { c: { ...(cat(v) || { nome: '', gruppo: 'tempo', icona: 'stella' }) } }),
  gruppoCategoria(v) { ui.c.gruppo = v; disegna(); },
  iconaCategoria(v) { ui.c.icona = v; disegna(); },
  archivia: () => registraCategoria({ id: ui.c.id, archiviata: !ui.c.archiviata }),
  scegliFile: () => $('#file').click(),
  async esporta() {
    const file = new File([L.inCsv(dati.movimenti, nomeCat)], `dindy-${L.oggi()}.csv`, { type: 'text/csv' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async esci() {
    if (dati.coda.length) { await sinc(); if (dati.coda.length) return avviso('Ci sono spese non ancora inviate. Riprova quando hai rete.'); }
    await sb.auth.signOut({ scope: 'local' });
  },
};

async function registraCategoria(c) {
  ui.occupato = true; disegna();
  try { await salvaCategoria(c); ui.occupato = false; vai('impostazioni'); } catch (e) { ui.occupato = false; ui.errore = e.message; disegna(); }
}

document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) azioni[b.dataset.a](b.dataset.v); });
document.addEventListener('input', (e) => {
  const c = e.target.dataset.c, v = e.target.value;
  if (c === 'nota') ui.b.nota = v;
  if (c === 'nomeCategoria') ui.c.nome = v;
  if (c === 'cerca') { ui.cerca = v; ui.limite = 80; $('#elenco').innerHTML = elenco(); }
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.c === 'data' && e.target.value) { ui.b.data = e.target.value; disegna(); }
  if (e.target.id === 'file' && e.target.files.length) {
    const file = [...e.target.files];
    Object.assign(ui, { occupato: true, errore: '', messaggio: '' }); disegna();
    try { const r = await importa(await Promise.all(file.map((f) => f.text()))); ui.messaggio = `${r.nuove} movimenti importati.${r.presenti ? ` ${r.presenti} c’erano già.` : ''}`; } catch (x) { ui.errore = x.message; }
    ui.occupato = false; disegna();
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (ui.occupato) return;
  if (e.target.dataset.f === 'categoria') { const { id, gruppo, icona: i } = ui.c; const nome = ui.c.nome.trim(); if (nome) registraCategoria({ ...(id ? { id } : {}), nome, gruppo, icona: i }); return; }
  await inviaAccesso(e.target, ui, disegna);
  disegna();
});
window.addEventListener('popstate', () => { if (!dati.utente) return; if (['modifica', 'categoria'].includes(ui.vista) || ui.vista !== 'home') { ui.vista = ui.vista === 'categoria' ? 'impostazioni' : ui.vista === 'modifica' ? ui.da || 'home' : 'home'; disegna(); } });
window.addEventListener('resize', () => { if (ui.vista === 'home') disegnaMappa(); });
window.addEventListener('online', () => dati.utente && sinc());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !dati.utente) return;
  if (ui.vista === 'home' && ui.mese < L.oggi().slice(0, 7) && ui.meseVisto !== L.oggi().slice(0, 7)) ui.mese = L.oggi().slice(0, 7);
  ui.meseVisto = L.oggi().slice(0, 7); sinc();
});
ui.meseVisto = ui.mese;

sb.auth.onAuthStateChange((evento, sessione) => {
  if (evento === 'PASSWORD_RECOVERY') { ui.recupero = true; ui.vista = 'accesso'; ui.modo = 'nuova'; }
  const u = sessione?.user;
  if (u && dati.utente?.id !== u.id) { apri({ id: u.id, email: u.email }); if (!ui.recupero) ui.vista = 'home'; disegna(); setTimeout(() => sinc(), 0); }
  else if (!u) { chiudi(); Object.assign(ui, { vista: 'accesso', modo: ui.modo === 'nuova' ? 'entra' : ui.modo }); disegna(); }
  else if (evento === 'PASSWORD_RECOVERY') disegna();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
