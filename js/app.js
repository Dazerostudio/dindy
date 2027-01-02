import * as L from './logica.js';
import { icona, SCEGLIBILI } from './icone.js';
import { sb, dati, apri, chiudi, sincronizza, salva, elimina, salvaCategoria, salvaComune, eliminaComune, importa, leggiCollegamenti, creaCollegamento, scollega } from './dati.js';
import { vistaCoppia, blocchiCoppia, sceltaCoppia, selettore, strisciaCoppia, bozzaCoppia, azioniCoppia } from './coppia.js';
import { daRicordare } from './analisi.js';
import { vistaReport, vistaRisparmio, azioniReport } from './report.js';
import { vistaAccesso, inviaAccesso } from './accesso.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const colore = (g) => L.GRUPPI.find((x) => x.id === g)?.colore || '#DCE1EC';
const cat = (id) => dati.categorie.find((c) => c.id === id);
const nomeCat = (id) => cat(id)?.nome || '';
const ui = { vista: 'accesso', modo: 'entra', periodo: L.periodo('mese'), menuPeriodo: false, gruppo: null, cerca: '', limite: 80, b: null, tutte: false, errore: '', occupato: false, attesa: false, c: null, messaggio: '' };

const DESCRIZIONE = 'Quando pago con Apple Pay con una qualsiasi delle mie carte, esegui subito senza chiedere conferma. Usa "Ottieni contenuti di URL" su https://example.com con metodo POST e corpo della richiesta JSON con due campi di testo: "importo" uguale all’importo della transazione e "negozio" uguale all’esercente della transazione. Poi mostra una notifica con il contenuto ottenuto dall’URL.';
const VISTE = [['blocchi', 'Blocchi'], ['barre', 'Barre'], ['ciambella', 'Ciambella']];
// La scelta vale per questo telefono; se la memoria non c'e' si parte dai blocchi.
let grafico = 'blocchi';
try { const g = localStorage.getItem('dindy-grafico'); if (VISTE.some(([v]) => v === g)) grafico = g; } catch { /* si usa quella di partenza */ }

let timerAvviso;
function avviso(testo, azione, fai) {
  clearTimeout(timerAvviso);
  $('#avviso').innerHTML = `<div><span>${esc(testo)}</span>${azione ? `<button type="button">${esc(azione)}</button>` : ''}</div>`;
  if (azione) $('#avviso button').onclick = () => { $('#avviso').innerHTML = ''; fai(); };
  const sparisce = () => { timerAvviso = setTimeout(() => { $('#avviso').innerHTML = ''; }, azione ? 7000 : 4000); };
  sparisce();
  // Si trascina verso l'alto per toglierlo prima; se il gesto e' troppo corto torna al suo posto.
  const el = $('#avviso').firstElementChild; let da = null, su = 0;
  el.onpointerdown = (e) => { if (e.target.closest('button')) return; da = e.clientY; su = 0; clearTimeout(timerAvviso); el.setPointerCapture(e.pointerId); el.style.transition = 'none'; };
  el.onpointermove = (e) => { if (da === null) return; su = Math.min(0, e.clientY - da); el.style.transform = `translateY(${su}px)`; };
  el.onpointerup = el.onpointercancel = () => {
    if (da === null) return;
    da = null; el.style.transition = '';
    if (su < -24) { el.style.transform = 'translateY(-160px)'; timerAvviso = setTimeout(() => { $('#avviso').innerHTML = ''; }, 200); } else { el.style.transform = ''; sparisce(); }
  };
}

function vai(vista, extra = {}) {
  // Tornando al report, la Home ritrova il periodo che aveva.
  if (ui.ritorno && ui.periodoHome && !extra.b) { ui.periodo = ui.periodoHome; ui.periodoHome = null; }
  Object.assign(ui, { errore: '', messaggio: '', importato: null, menuGrafico: false, menuPeriodo: false, ritorno: null }, extra, { vista });
  history.pushState({ vista }, '');
  disegna(); window.scrollTo(0, 0);
}
const testa = (dove, testo, destra = '') => `<div class="testa"><button class="link" data-a="vai" data-v="${dove}">${icona('indietro', 22)}${testo}</button>${destra}</div>`;

// --- Schermate ---
const viste = {
  accesso: () => vistaAccesso(ui, esc),

  home() {
    const p = ui.periodo, mese = L.nel(dati.movimenti, p), prima = L.spostaPeriodo(p, -1), totPrima = prima === p ? 0 : L.totale(L.nel(dati.movimenti, prima)), quante = mese.filter(L.conta).length;
    const rapide = L.piuUsate(dati.movimenti, dati.categorie, L.piuGiorni(L.oggi(), -90)).slice(0, 4);
    return `<div class="pagina" style="padding-bottom:12px;gap:12px">
      <div class="testa">${scegliPeriodo()}
        <div style="display:flex;align-items:center;gap:6px;margin-right:-10px"><button class="link" data-a="movimenti">Movimenti</button><button class="icona" data-a="vai" data-v="menu" aria-label="Menu">${icona('menu', 24)}</button></div></div>
      ${selettore('home')}${pannelloPeriodo()}
      <div class="capo"><h1 class="totale">${L.euro(L.totale(mese))}</h1><button class="icona cambia" data-a="menuGrafico" aria-label="Cambia grafico" aria-expanded="${!!ui.menuGrafico}">${icona(grafico, 24)}</button></div>
      <div style="margin-top:-10px"><p class="muto">${totPrima ? `${L.nomePeriodo(prima)}${p.tipo === 'mese' ? ' si era chiuso a' : ':'} ${L.euro(totPrima)}` : quante === 1 ? '1 spesa' : `${quante.toLocaleString('it-IT', { useGrouping: 'always' })} spese`}${ui.attesa ? '. In attesa di rete' : ''}</p></div>
      ${ui.menuGrafico ? `<div class="terzi" role="group" aria-label="Tipo di grafico">${VISTE.map(([v, t]) => `<button class="pasticca" data-a="scegliGrafico" data-v="${v}" aria-pressed="${grafico === v}">${icona(v, 20)}${t}</button>`).join('')}</div>` : ''}
      ${strisciaSistemare()}${strisciaManca()}${strisciaCoppia()}${strisciaRimborsi()}
      ${L.perGruppo(mese, dati.categorie).length ? '<div class="mappa" id="mappa"></div>' : dati.pronti ? `<div class="vuoto"><h2>${L.totale(mese) ? 'Scegli dove metterle' : dati.movimenti.length ? 'Nessuna spesa in questo periodo' : 'Qui vedrai dove vanno i soldi'}</h2><p class="muto">${L.totale(mese) ? 'Le spese arrivate da sole aspettano una categoria.' : dati.movimenti.length ? 'Tocca Aggiungi spesa per segnare la prima.' : 'Aggiungi una spesa oppure importa lo storico da Monefy.'}</p>${dati.movimenti.length ? '' : '<button class="secondario" data-a="vai" data-v="dati">Importa lo storico</button>'}</div>` : '<div class="vuoto"><p class="muto">Carico le tue spese…</p></div>'}
    </div>
    <div class="fascia"><button class="grande" data-a="nuova">${icona('piu', 28)}Aggiungi spesa</button><div class="griglia">${rapide.map((c) => cella(c, false, 'nuova')).join('')}</div></div>`;
  },

  modifica() {
    const b = ui.b, usate = L.piuUsate(dati.movimenti, dati.categorie, L.piuGiorni(L.oggi(), -90));
    let mostra = ui.tutte ? dati.categorie.filter((c) => !c.archiviata || c.id === b.categoria_id) : usate.slice(0, 7);
    if (!ui.tutte && b.categoria_id && !mostra.some((c) => c.id === b.categoria_id) && cat(b.categoria_id)) mostra = [cat(b.categoria_id), ...mostra.slice(0, 6)];
    const spesa = b.tipo === 'spesa', cent = L.inCentesimi(b.testo);
    const pronta = cent > 0 && (!spesa || b.categoria_id) && !(b.coppia?.modo === 'parte' && L.inCentesimi((b.coppia.parte || '').replace('.', ',')) > cent);
    const dice = !cent ? 'Scrivi l’importo' : !pronta ? 'Scegli una categoria' : spesa ? `Salva in ${nomeCat(b.categoria_id)}${b.coppia ? ', di coppia' : ''}` : 'Salva entrata';
    return `<div class="pagina"><div class="testa"><button class="link" data-a="annulla">Annulla</button><div class="scelta" role="group" aria-label="Tipo">${[['spesa', 'Spesa'], ['entrata', 'Entrata']].map(([v, t]) => `<button data-a="tipo" data-v="${v}" aria-pressed="${b.tipo === v}">${t}</button>`).join('')}</div></div>
      <div class="num importo" aria-live="polite" aria-label="Importo ${esc(b.testo)} euro">${esc(b.testo)} €</div>
      <div class="fila"><label class="pasticca">${esc(L.nomeGiorno(b.data))}<input type="date" data-c="data" aria-label="Data" value="${b.data}" max="${L.piuGiorni(L.oggi(), 366)}"></label>
        ${b.coppia ? '' : `<button class="pasticca" data-a="conto">${b.conto === 'contanti' ? 'Contanti' : 'Carta'}</button>`}
        ${spesa && !b.coppia ? `<button class="pasticca" data-a="rimborso" aria-pressed="${b.da_rimborsare}">Da rimborsare</button>` : ''}${spesa && dati.coppia?.attiva ? `<button class="pasticca" data-a="diCoppia" aria-pressed="${!!b.coppia}">${icona('coppia', 20)}Di coppia</button>` : ''}</div>
      ${spesa && b.coppia ? sceltaCoppia(b, cent) : ''}
      <input class="campo" data-c="nota" aria-label="Nota" placeholder="${spesa ? 'Dove o cosa (facoltativo)' : 'Da chi (facoltativo)'}" maxlength="300" enterkeyhint="done" autocomplete="off" value="${esc(b.nota)}">
      <div id="proposte"></div>
      ${spesa ? `<div class="griglia">${mostra.map((c) => cella(c, c.id === b.categoria_id, 'categoria')).join('')}${ui.tutte ? '' : `<button class="cella" style="background:#DCE1EC" data-a="tutte">${icona('altro', 22)}Altre</button>`}</div>` : ''}
      <div class="tasti">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((t) => `<button data-a="tasto" data-v="${t}" aria-label="${t === '⌫' ? 'Cancella' : t === ',' ? 'Virgola' : t}">${t === '⌫' ? icona('cancella', 26) : t}</button>`).join('')}</div>
      <button class="primario" data-a="salva" ${pronta ? '' : 'disabled'}>${esc(dice)}</button>${b.id ? '<button class="pericolo" data-a="elimina">Elimina</button>' : ''}</div>`;
  },

  movimenti() {
    return `<div class="pagina">${testa(ui.ritorno || 'home', ui.ritorno ? 'Report' : 'Home', scegliPeriodo())}${pannelloPeriodo()}<h1>Movimenti</h1>
      <input class="campo" type="search" data-c="cerca" aria-label="Cerca nei movimenti" placeholder="Cerca negozio, nota o importo" value="${esc(ui.cerca)}">
      <div class="fila">${[[null, 'Tutti'], ...L.GRUPPI.map((g) => [g.id, g.nome])].map(([v, t]) => `<button class="pasticca" data-a="filtro" data-v="${v || ''}" aria-pressed="${ui.gruppo === v}">${t}</button>`).join('')}</div>
      ${dettaglioGruppo()}${ui.gruppo ? '' : strisciaRimborsi()}<div class="elenco" id="elenco" style="flex:1">${elenco()}</div><button class="primario" data-a="nuova">${icona('piu', 22)}Aggiungi spesa</button></div>`;
  },

  sistema() {
    const m = dati.movimenti.find((x) => x.id === ui.b.id), s = cat(ui.b.proposta || L.suggerisci(m, dati.movimenti, dati.categorie));
    const usate = L.piuUsate(dati.movimenti, dati.categorie, L.piuGiorni(L.oggi(), -90)).filter((c) => c.id !== s?.id);
    const altri = dati.movimenti.filter(L.daSistemare).length - 1;
    return `<div class="pagina"><div class="testa"><button class="link" data-a="vai" data-v="home">Più tardi</button><button class="link" data-a="apri" data-v="${m.id}">Modifica</button></div>
      <div><div class="num importo">${L.euro(m.centesimi)}</div><p class="muto">${esc(L.nomeGiorno(m.data))}${m.origine === 'applepay' && m.creato_il ? ` alle ${L.ora(m.creato_il)}, Apple Pay` : m.origine === 'paypal' ? ', PayPal' : ''}</p></div>
      <label class="etichetta">Dove<input class="campo" data-c="nota" maxlength="300" enterkeyhint="done" autocomplete="off" placeholder="Nome del negozio" value="${esc(ui.b.nota)}"></label><div id="proposte"></div>
      ${s ? `<button class="proposta" style="background:${colore(s.gruppo)}" data-a="sistemaIn" data-v="${s.id}">${icona(s.icona, 28)}<span><b>Salva in ${esc(s.nome)}</b><span>Come le altre volte</span></span></button>` : ''}
      <h2>${s ? 'Oppure scegli' : 'Dove la mettiamo?'}</h2><div class="griglia">${(ui.tutte ? usate : usate.slice(0, 7)).map((c) => cella(c, false, 'sistemaIn')).join('')}${ui.tutte ? '' : `<button class="cella" style="background:#DCE1EC" data-a="tutte">${icona('altro', 22)}Altre</button>`}</div>
      <div class="fila"><button class="pasticca" data-a="rimborso" aria-pressed="${ui.b.da_rimborsare}">Da rimborsare</button>${dati.coppia?.attiva ? `<button class="pasticca" data-a="passaCoppia">${icona('coppia', 20)}Di coppia</button>` : ''}</div>
      <p class="muto">${m.negozio ? 'La prossima volta, in questo negozio, Dindy userà da sola il nome e la categoria che scegli ora.' : ''}${altri > 0 ? ` Dopo questa ${altri === 1 ? 'ne resta un’altra' : `ne restano altre ${altri}`}.` : ''}</p></div>`;
  },

  collega() {
    const l = dati.collegamenti;
    const tasto = (a, t, v = '') => `<button class="primario" data-a="${a}" data-v="${v}" ${ui.occupato ? 'disabled' : ''}>${ui.occupato ? 'Un attimo…' : t}</button>`;
    return `<div class="pagina">${testa('menu', 'Menu')}<h1>Pagamenti automatici</h1>
      ${ui.script ? `<div class="esito"><h2>PayPal è pronto da collegare</h2><p>I due testi qui sotto vanno incollati una volta sola in Google, meglio da computer. Il primo contiene la tua chiave: non mandarlo a nessuno.</p>${tasto('copiaTesto', '1. Copia lo script', 'script')}<button class="secondario" style="background:#fff" data-a="copiaTesto" data-v="permessi">2. Copia i permessi</button></div>
      <h2>Come si fa</h2><ol class="passi"><li>Apri <b>script.google.com</b> con la Gmail dove arrivano le ricevute PayPal e tocca <b>Nuovo progetto</b>.</li><li>Cancella quello che c’è in <b>Codice.gs</b> e incolla lo <b>script</b>.</li><li>Apri <b>Impostazioni progetto</b> (l’ingranaggio) e spunta <b>Mostra il file manifest appsscript.json</b>.</li><li>Torna all’editor, apri <b>appsscript.json</b>, cancella tutto e incolla i <b>permessi</b>. Salva.</li><li>Torna su Codice.gs, scegli la funzione <b>avvia</b> in alto e tocca <b>Esegui</b>.</li><li>Autorizza con il tuo account. Google avvisa che l’app non è verificata, perché l’hai creata tu: scegli <b>Avanzate</b>, poi <b>Vai al progetto</b>. Il permesso è di sola lettura.</li><li>In basso deve comparire <b>Dindy e PayPal sono collegati</b>.</li></ol>`
    : ui.indirizzo ? `<div class="esito"><h2>Indirizzo pronto</h2><p>Copialo e incollalo nell’automazione. Lo vedi solo adesso: è come una chiave, non mandarlo a nessuno.</p>${tasto('copiaTesto', 'Copia indirizzo', 'indirizzo')}</div>
      <h2>Crea l’automazione</h2><ol class="passi"><li>Copia la <b>descrizione</b> qui sotto, apri <b>Comandi Rapidi</b>, crea un nuovo comando e incollala dove dice “Descrivi un comando rapido”.<button class="secondario" style="margin-top:8px" data-a="copiaTesto" data-v="descrizione">Copia descrizione</button></li><li>Tocca <b>Modifica</b> e controlla che ci siano <b>Qualsiasi carta</b>, <b>POST</b>, <b>JSON</b> e i campi <b>importo</b> e <b>negozio</b>.</li><li>Torna qui, tocca <b>Copia indirizzo</b> e incollalo al posto di <b>https://example.com</b>.</li><li>Tocca <b>▶</b> e consenti la connessione. La notifica “arrivato senza importo” vuol dire che funziona.</li></ol>`
    : `<div class="esito"><h2>Apple Pay</h2><p>Ogni pagamento arriva da solo, con importo e negozio. Va collegato su ogni telefono con cui paghi.</p>${tasto('creaCollegamento', 'Collega questo telefono', 'applepay')}</div>
      <div class="esito"><h2>PayPal</h2><p>Dindy legge le ricevute nella tua Gmail, anche quelle degli abbonamenti. Si collega una volta per tutti i telefoni.</p>${l?.some((c) => c.tipo === 'paypal') ? '<p><b>Già collegato.</b> Per rifarlo, prima rimuovilo qui sotto.</p>' : tasto('creaCollegamento', 'Collega PayPal', 'paypal')}</div>`}
      ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}
      ${l?.length ? `<h2>Collegamenti attivi</h2><div>${l.map((c) => `<div class="voce"><span class="t"><b>${c.tipo === 'paypal' ? 'PayPal' : 'Apple Pay'}</b><span class="piccolo">${c.ultimo_uso ? `Ultimo pagamento: ${L.nomeGiorno(L.oggi(new Date(c.ultimo_uso))).toLowerCase()} alle ${L.ora(c.ultimo_uso)}` : 'Nessun pagamento ancora'}</span></span><button class="pasticca" data-a="scollega" data-v="${c.id}">Rimuovi</button></div>`).join('')}</div>` : ''}</div>`;
  },

  rimborsi() {
    const tutte = dati.movimenti.filter((m) => m.tipo === 'spesa' && m.da_rimborsare), da = tutte.filter((m) => !m.rimborsata_il), fatte = tutte.filter((m) => m.rimborsata_il);
    return `<div class="pagina" style="gap:22px">${testa('home', 'Home')}<div><p style="font-size:20px;font-weight:600">Da farti rimborsare</p><h1 class="importo">${L.euro(da.reduce((s, m) => s + m.centesimi, 0))}</h1><p class="muto">Queste spese non entrano nel tuo totale</p></div>
      <div>${da.map((m) => `<div class="voce"><button class="voce" data-a="apri" data-v="${m.id}">${quadro(m)}<span class="t"><b>${esc(titolo(m))}</b><span class="piccolo">${L.euro(m.centesimi)}, ${L.nomeGiorno(m.data).toLowerCase()}</span></span></button><button class="pasticca" aria-pressed="true" data-a="rimborsata" data-v="${m.id}">Rimborsata</button></div>`).join('') || '<p class="muto">Niente in sospeso. Quando aggiungi una spesa puoi segnarla come “Da rimborsare”.</p>'}</div>
      ${fatte.length ? `<div><h2>Già rimborsate</h2>${fatte.map((m) => voce(m, `Rimborsata: ${L.nomeGiorno(m.rimborsata_il).toLowerCase()}`)).join('')}</div>` : ''}</div>`;
  },

  menu() {
    const n = ricordi().length, righe = [['report', 'Report', 'Cosa è salito e cosa è sceso'], ['risparmio', 'Risparmio', n ? (n === 1 ? 'Forse manca una spesa' : `Forse mancano ${n} spese`) : 'Quanto puoi tagliare in un anno'], ['portafogli', 'Portafogli', 'Conto di coppia e categorie'], ['collega', 'Pagamenti automatici', 'Apple Pay e PayPal', 'telefono'], ['dati', 'Dati e account', 'Esporta, importa, esci']];
    return `<div class="pagina">${testa('home', 'Home')}<h1>Dindy</h1><nav class="menu">${righe.map(([v, t, d, i]) => `<button data-a="${v === 'collega' ? 'collega' : 'vai'}" data-v="${v}">${icona(i || v, 26)}<span><b>${t}</b><span class="piccolo">${d}</span></span>${icona('avanti', 18)}</button>`).join('')}</nav></div>`;
  },

  coppia: () => vistaCoppia(ui),
  report: () => vistaReport(ui, testa),
  risparmio: () => vistaRisparmio(ui, testa, ricordi()),

  portafogli() {
    return `<div class="pagina">${testa('menu', 'Menu')}<h1>Portafogli</h1>
      ${blocchiCoppia(ui)}
      <h2 style="margin-top:8px">Categorie</h2>${L.GRUPPI.map((g) => { const l = dati.categorie.filter((c) => c.gruppo === g.id && !c.archiviata); return `<div class="gruppo" style="background:${g.colore}"><h2>${g.nome}</h2><div class="fila">${l.map((c) => `<button class="pasticca" data-a="categoriaApri" data-v="${c.id}">${icona(c.icona, 20)}${esc(c.nome)}</button>`).join('')}</div></div>`; }).join('')}
      ${dati.categorie.some((c) => c.archiviata) ? `<div class="gruppo" style="background:var(--fondo)"><h2>Archiviate</h2><div class="fila">${dati.categorie.filter((c) => c.archiviata).map((c) => `<button class="pasticca" data-a="categoriaApri" data-v="${c.id}">${icona(c.icona, 20)}${esc(c.nome)}</button>`).join('')}</div></div>` : ''}
      <button class="primario" data-a="categoriaApri">Nuova categoria</button></div>`;
  },

  dati() {
    return `<div class="pagina">${testa('menu', 'Menu')}<h1>Dati e account</h1>
      <p class="muto">${dati.movimenti.length ? `${dati.movimenti.length.toLocaleString('it-IT', { useGrouping: 'always' })} movimenti salvati.` : 'Nessun movimento salvato.'} L’esportazione è la tua copia di sicurezza: falla ogni tanto.</p>
      <button class="secondario" data-a="esporta" ${dati.movimenti.length ? '' : 'disabled'}>Esporta tutto</button>
      ${statoImport()}
      <button class="secondario" data-a="scegliFile" ${ui.occupato ? 'disabled' : ''}>${ui.occupato ? 'Importazione in corso' : storico().length ? 'Importa un altro file' : 'Importa lo storico'}</button><input id="file" type="file" accept=".csv,text/csv,text/plain" multiple hidden>
      ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}
      <button class="pericolo" data-a="esci">Esci da ${esc(dati.utente?.email)}</button></div>`;
  },

  categoria() {
    const c = ui.c;
    return `<div class="pagina">${testa('portafogli', 'Portafogli')}<h1>${c.id ? 'Modifica categoria' : 'Nuova categoria'}</h1><form class="modulo" data-f="categoria">
      <label class="etichetta">Nome<input class="campo" name="nome" data-c="nomeCategoria" maxlength="40" required autocomplete="off" value="${esc(c.nome)}"></label>
      <div class="etichetta">Gruppo<div class="fila">${L.GRUPPI.map((g) => `<button type="button" class="pasticca" data-a="gruppoCategoria" data-v="${g.id}" aria-pressed="${c.gruppo === g.id}">${g.nome}</button>`).join('')}</div></div>
      <div class="etichetta">Icona<div class="griglia">${[...new Set([c.icona, ...SCEGLIBILI])].map((n) => `<button type="button" class="cella" style="background:${colore(c.gruppo)}" data-a="iconaCategoria" data-v="${n}" aria-label="Icona ${n}" aria-pressed="${c.icona === n}">${icona(n, 26)}</button>`).join('')}</div></div>
      ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}<button class="primario" ${ui.occupato ? 'disabled' : ''}>Salva categoria</button></form>
      ${c.id ? `<button class="pericolo" data-a="archivia">${c.archiviata ? 'Ripristina' : 'Archivia'}</button><p class="piccolo">Archiviandola non la vedrai più quando aggiungi una spesa. Le spese già segnate restano.</p>` : ''}</div>`;
  },
};

const cella = (c, attiva, azione) => `<button class="cella" style="background:${colore(c.gruppo)}" data-a="${azione}" data-v="${c.id}" ${azione === 'categoria' ? `aria-pressed="${attiva}"` : ''}>${icona(c.icona, 22)}<span>${esc(c.nome)}</span></button>`;
const titolo = (m) => m.nota || nomeCat(m.categoria_id) || (m.tipo === 'entrata' ? 'Entrata' : 'Pagamento');
const quadro = (m) => { const c = cat(m.categoria_id); return `<span class="q" style="background:${m.tipo === 'entrata' ? '#DDF3E6' : colore(c?.gruppo)}">${icona(m.tipo === 'entrata' ? 'giu' : c?.icona, 23)}</span>`; };
const voce = (m, sotto) => `<button class="voce" data-a="apri" data-v="${m.id}">${quadro(m)}<span class="t"><b>${esc(titolo(m))}</b><span class="piccolo">${esc(sotto || (m.tipo === 'entrata' ? 'Entrata' : nomeCat(m.categoria_id) || 'Da sistemare') + (m.comune ? ', la tua parte' : '') + (m.da_rimborsare ? (m.rimborsata_il ? ', rimborsata' : ', da rimborsare') : ''))}</span></span><span class="num">${m.tipo === 'entrata' ? '+' : ''}${L.euro(m.centesimi)}</span></button>`;
// Dentro un gruppo si vede quanto pesa ogni categoria; toccandola restano solo le sue spese.
function dettaglioGruppo() {
  if (!ui.gruppo) return '';
  const ms = L.nel(dati.movimenti, ui.periodo).filter(L.conta), righe = dati.categorie.filter((c) => c.gruppo === ui.gruppo).map((c) => ({ c, t: L.totale(ms.filter((m) => m.categoria_id === c.id)) })).filter((r) => r.t || !r.c.archiviata).sort((a, b) => b.t - a.t);
  const tot = righe.reduce((s, r) => s + r.t, 0);
  return `<div class="gruppo" style="background:${colore(ui.gruppo)}">${righe.map(({ c, t }) => `<button class="dettaglio" data-a="filtroCategoria" data-v="${c.id}" aria-pressed="${ui.categoria === c.id}">${icona(c.icona, 20)}<b>${esc(c.nome)}</b><span class="num">${L.euro(t)}</span><span class="pc">${tot ? esc(L.percento(t, tot)) : ''}</span></button>`).join('')}</div>`;
}
function scegliPeriodo() {
  const p = ui.periodo, fermo = ['tutto', 'libero'].includes(p.tipo);
  const freccia = (n, i, t, spenta) => (fermo ? '' : `<button class="icona" data-a="sposta" data-v="${n}" aria-label="${t}" ${spenta ? 'disabled' : ''}>${icona(i, 20)}</button>`);
  return `<div class="periodo${fermo ? ' fermo' : ''}">${freccia(-1, 'indietro', 'Periodo precedente')}<button data-a="menuPeriodo" aria-expanded="${ui.menuPeriodo}" aria-label="Periodo: ${L.nomePeriodo(p)}. Cambia">${L.nomePeriodo(p)}${icona('apri', 16)}</button>${freccia(1, 'avanti', 'Periodo successivo', p.a >= L.oggi())}</div>`;
}
function pannelloPeriodo() {
  if (!ui.menuPeriodo) return '';
  const p = ui.periodo, data = (c, t, v) => `<label class="pasticca">${t} ${+v.slice(8)} ${L.MESI[+v.slice(5, 7) - 1].slice(0, 3)} ${v.slice(0, 4)}<input type="date" data-c="${c}" aria-label="${t}" value="${v}"></label>`;
  return `<div class="esito"><div class="fila" role="group" aria-label="Periodo">${L.PERIODI.map(([v, t]) => `<button class="pasticca" data-a="scegliTipo" data-v="${v}" aria-pressed="${p.tipo === v}">${t}</button>`).join('')}</div>${p.tipo === 'libero' ? `<div class="date">${data('da', 'Dal', p.da)}${data('a', 'Al', p.a)}</div><button class="primario" data-a="menuPeriodo">Fatto</button>` : ''}</div>`;
}
const storico = () => dati.movimenti.filter((m) => m.origine === 'monefy');
function statoImport() {
  const s = storico(), n = (x) => x.toLocaleString('it-IT', { useGrouping: 'always' });
  if (ui.occupato) return `<div class="esito" role="status"><h2>Importo lo storico…</h2><p>${ui.avanza ? `${n(ui.avanza[0])} di ${n(ui.avanza[1])} movimenti` : 'Leggo il file'}</p><progress ${ui.avanza ? `value="${ui.avanza[0]}" max="${ui.avanza[1]}"` : ''}></progress></div>`;
  if (ui.importato) return `<div class="esito fatto" role="status"><h2>${ui.importato.nuove ? 'Importazione completata' : 'Era già tutto importato'}</h2><p>${ui.importato.nuove ? `${n(ui.importato.nuove)} movimenti importati.${ui.importato.presenti ? ` ${n(ui.importato.presenti)} c’erano già.` : ''}` : 'Non ho aggiunto doppioni.'}</p></div>`;
  return s.length ? `<div class="esito fatto"><h2>Storico importato</h2><p>${n(s.length)} movimenti, dal ${s.at(-1).data.split('-').reverse().join('/')} al ${s[0].data.split('-').reverse().join('/')}</p></div>` : '';
}
// La riga scorre verso sinistra e scopre Elimina: e' uno scorrimento nativo, senza gesti inventati.
const scorri = (m) => `<div class="scorri">${voce(m)}<button class="via" data-a="eliminaRiga" data-v="${m.id}" aria-label="Elimina ${esc(titolo(m))}">Elimina</button></div>`;
// Promemoria messi da parte: valgono per questo telefono e per quel mese.
let messiViaLetti = [];
try { messiViaLetti = JSON.parse(localStorage.getItem('dindy-promemoria')) || []; } catch { /* si riparte da zero */ }
const ricordi = () => daRicordare(dati.movimenti, dati.categorie, L.oggi()).filter((r) => !messiViaLetti.includes(r.chiave) && !(dati.coppia?.attiva && dati.coppia.affitto_centesimi && r.categoria_id === L.trovaCategoria('Affitto', dati.categorie)?.id));
function strisciaManca() {
  const l = ricordi();
  return l.length ? `<button class="striscia" data-a="vai" data-v="risparmio"><span><b>Manca ${esc(l[0].nome)}?</b><span class="piccolo">${l.length > 1 ? `E ${l.length === 2 ? 'un’altra spesa' : `altre ${l.length - 1} spese`} che di solito segni` : `Di solito la segni entro il ${l[0].giorno} del mese`}</span></span><span class="link">Guarda</span></button>` : '';
}
function strisciaSistemare() {
  const l = dati.movimenti.filter(L.daSistemare);
  return l.length ? `<button class="striscia forte" data-a="sistema" data-v="${l[0].id}"><span><b>${l.length === 1 ? '1 spesa da sistemare' : l.length + ' spese da sistemare'}</b><span class="piccolo">${esc(l[0].nota || 'Pagamento')}, ${L.euro(l[0].centesimi)}</span></span><span class="link">Sistema</span></button>` : '';
}
function strisciaRimborsi() {
  const da = dati.movimenti.filter((m) => m.tipo === 'spesa' && m.da_rimborsare && !m.rimborsata_il);
  return da.length ? `<button class="striscia" data-a="vai" data-v="rimborsi"><span><b>Da farti rimborsare, ${L.euro(da.reduce((s, m) => s + m.centesimi, 0))}</b><span class="piccolo">${da.length === 1 ? '1 spesa' : da.length + ' spese'}</span></span><span class="link">Apri</span></button>` : '';
}
function elenco() {
  // Cercando si guarda tutto lo storico, altrimenti solo il periodo scelto.
  let l = ui.cerca.trim() ? L.cerca(dati.movimenti, ui.cerca, nomeCat) : L.nel(dati.movimenti, ui.periodo);
  if (ui.gruppo) l = l.filter((m) => cat(m.categoria_id)?.gruppo === ui.gruppo);
  if (ui.categoria) l = l.filter((m) => m.categoria_id === ui.categoria);
  if (!l.length) return `<p class="muto">${ui.cerca.trim() ? 'Nessun risultato. Prova con una parola più corta.' : 'Nessun movimento qui.'}</p>`;
  const giorni = new Map();
  for (const m of l.slice(0, ui.limite)) giorni.set(m.data, [...(giorni.get(m.data) || []), m]);
  const capo = ui.cerca.trim() || ui.gruppo ? `<p class="muto">${l.length === 1 ? '1 movimento' : l.length.toLocaleString('it-IT') + ' movimenti'}, ${L.euro(L.totale(l))}</p>` : '';
  return capo + [...giorni].map(([g, ms]) => `<div class="giorno"><div><h3>${L.nomeGiorno(g)}</h3>${L.totale(ms) ? `<span>${L.euro(L.totale(ms))}</span>` : ''}</div>${ms.map(scorri).join('')}</div>`).join('') + (l.length > ui.limite ? '<button class="secondario" data-a="altri">Mostra altri</button>' : '');
}
function disegnaMappa() {
  const el = $('#mappa'); if (!el) return;
  const w = el.clientWidth, h = el.clientHeight, ms = L.nel(dati.movimenti, ui.periodo);
  const gruppi = L.perGruppo(ms, dati.categorie), tot = gruppi.reduce((s, g) => s + g.centesimi, 0);
  el.className = { blocchi: 'mappa', barre: 'barre', ciambella: 'anello' }[grafico];
  const quota = (g) => `<b class="num">${L.euroTondo(g.centesimi)}</b> <span class="pc">${esc(L.percento(g.centesimi, tot))}</span>`;
  if (grafico === 'barre') {
    el.innerHTML = gruppi.map((g) => `<button data-a="gruppoHome" data-v="${g.id}"><span class="riga"><span>${g.nome}</span><span>${quota(g)}</span></span><span class="binario"><span style="width:${Math.max(1.5, (g.centesimi / gruppi[0].centesimi) * 100)}%;background:${g.colore}"></span></span></button>`).join('');
    return;
  }
  if (grafico === 'ciambella') {
    const giro = 2 * Math.PI * 40, minimo = 0.012; let da = 0;
    const archi = gruppi.map((g) => { const q = g.centesimi / tot, r = `<circle cx="50" cy="50" r="40" stroke="${g.colore}" stroke-width="19" stroke-dasharray="${Math.max(minimo, q - (gruppi.length > 1 ? 0.006 : 0)) * giro} ${giro}" stroke-dashoffset="${-da * giro}" data-a="gruppoHome" data-v="${g.id}"/>`; da += q; return r; }).join('');
    el.innerHTML = `<div class="tondo"><svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)">${archi}</g></svg><div><b class="num">${esc(L.percento(gruppi[0].centesimi, tot))}</b><span>${gruppi[0].nome}</span></div></div><div class="legenda">${gruppi.map((g) => `<button data-a="gruppoHome" data-v="${g.id}"><i style="background:${g.colore}"></i><span><span class="n">${g.nome}</span>${quota(g)}</span></button>`).join('')}</div>`;
    return;
  }
  el.innerHTML = L.riquadri(gruppi, w, h).map((r) => {
    const f = Math.max(17, Math.min(36, Math.sqrt(r.w * r.h) / 6, (r.w - 30) / (L.euroTondo(r.centesimi).length * 0.56))), prima = L.piuUsate(ms.filter((m) => cat(m.categoria_id)?.gruppo === r.id), dati.categorie.filter((c) => c.gruppo === r.id), '0')[0];
    return `<button data-a="gruppoHome" data-v="${r.id}" style="left:${r.x}px;top:${r.y}px;width:${r.w + (r.x + r.w >= w - 1 ? 4 : 0)}px;height:${r.h + (r.y + r.h >= h - 1 ? 4 : 0)}px;background:${r.colore}">${r.h > 100 && prima ? icona(prima.icona, 24) : ''}<span><span class="n">${r.nome}</span><span class="num" style="font-size:${f}px">${L.euroTondo(r.centesimi)}</span><span class="pc">${esc(L.percento(r.centesimi, tot))}</span></span></button>`;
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
  if (['home', 'coppia', 'rimborsi', 'report', 'menu'].includes(ui.vista)) disegna();
  else if (ui.vista === 'movimenti') $('#elenco').innerHTML = elenco();
}

const azioni = {
  vai: (v) => vai(v),
  modo(v) { ui.email = $('[name=email]')?.value; Object.assign(ui, { modo: v, errore: '', messaggio: '' }); disegna(); },
  sposta(v) { ui.periodo = L.spostaPeriodo(ui.periodo, +v); ui.limite = 80; disegna(); },
  menuPeriodo() { ui.menuPeriodo = !ui.menuPeriodo; disegna(); },
  scegliTipo(v) {
    const p = ui.periodo, g = L.oggi(), dentro = p.da <= g && g <= p.a, rif = dentro ? g : p.da;
    // Personalizzato parte dalle date che si stavano gia' guardando.
    ui.periodo = v === 'libero' ? (p.tipo === 'tutto' ? L.periodo('libero', L.piuGiorni(g, -30), g) : L.periodo('libero', p.da, dentro ? g : p.a)) : L.periodo(v, rif);
    ui.menuPeriodo = v === 'libero'; ui.limite = 80; disegna();
  },
  movimenti: () => vai('movimenti', { gruppo: null, categoria: null, cerca: '', limite: 80 }),
  menuGrafico() { ui.menuGrafico = !ui.menuGrafico; disegna(); },
  scegliGrafico(v) { grafico = v; ui.menuGrafico = false; try { localStorage.setItem('dindy-grafico', v); } catch { /* vale fino alla chiusura */ } disegna(); },
  gruppoHome: (v) => vai('movimenti', { gruppo: v, categoria: null, cerca: '', limite: 80 }),
  filtroCategoria(v) { ui.categoria = ui.categoria === v ? null : v; ui.limite = 80; disegna(); },
  filtro(v) { ui.gruppo = v || null; ui.categoria = null; ui.limite = 80; disegna(); },
  altri() { ui.limite += 200; $('#elenco').innerHTML = elenco(); },
  ...azioniCoppia(ui, { vai, disegna: () => disegna(), avviso, sinc: (p) => sinc(p), conAttesa: (f) => conAttesa(f) }),
  passaCoppia() { const m = dati.movimenti.find((x) => x.id === ui.b.id); vai('modifica', { b: { ...m, nota: ui.b.nota, testo: L.daCentesimi(m.centesimi), fresca: true, categoria_id: L.suggerisci(m, dati.movimenti, dati.categorie), coppia: bozzaCoppia() }, tutte: false, da: 'home' }); },
  nuova: (v) => vai('modifica', { b: { ...nuovaBozza(v || null), coppia: ui.vista === 'coppia' ? bozzaCoppia() : null }, tutte: false, da: ui.vista }),
  apri(v) { if (v.startsWith('c:')) return azioni.apriComune(v.slice(2)); const m = dati.movimenti.find((x) => x.id === v); if (m) vai('modifica', { b: { ...m, testo: L.daCentesimi(m.centesimi), fresca: true }, tutte: false, da: ui.vista }); },
  sistema(v) { const m = dati.movimenti.find((x) => x.id === v); vai('sistema', { b: { ...m }, tutte: false }); },
  sistemaIn(v) {
    const { id, nota, da_rimborsare } = ui.b, prima = dati.movimenti.find((x) => x.id === id);
    const p = salva({ id, nota: nota.trim(), da_rimborsare, categoria_id: v }), altra = dati.movimenti.find(L.daSistemare);
    if (altra) azioni.sistema(altra.id); else vai('home');
    avviso(`${L.euro(prima.centesimi)} in ${nomeCat(v)}`); sinc(p);
  },
  collega() { vai('collega', { indirizzo: '', script: '' }); leggiCollegamenti().then(() => ui.vista === 'collega' && disegna()).catch((e) => { ui.errore = e.message; if (ui.vista === 'collega') disegna(); }); },
  creaCollegamento: (tipo) => conAttesa(async () => {
    // I testi si preparano prima: la copia deve partire subito al tocco, altrimenti iOS la blocca.
    const leggi = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error('Non riesco a preparare lo script. Riprova.'); return r.text(); };
    const testi = tipo === 'paypal' ? await Promise.all([leggi('script/paypal.txt'), leggi('script/appsscript.txt')]) : null;
    const indirizzo = await creaCollegamento(tipo);
    if (testi) { ui.script = testi[0].replace('__INDIRIZZO__', indirizzo); ui.permessi = testi[1]; } else ui.indirizzo = indirizzo;
    window.scrollTo(0, 0);
  }),
  scollega: (v) => conAttesa(() => scollega(v)),
  async copiaTesto(v) {
    const t = v === 'descrizione' ? DESCRIZIONE : ui[v];
    try { await navigator.clipboard.writeText(t); avviso({ script: 'Script copiato', permessi: 'Permessi copiati', indirizzo: 'Indirizzo copiato', descrizione: 'Descrizione copiata' }[v]); } catch { avviso('Copia non riuscita. Riprova.'); }
  },
  ...azioniReport(ui, () => disegna()),
  segnaMancante(v) {
    const r = ricordi().find((x) => x.chiave === v), [a, m] = r.mese.split('-').map(Number), fine = new Date(Date.UTC(a, m, 0)).getUTCDate(), giorno = `${r.mese}-${String(Math.min(r.giorno, fine)).padStart(2, '0')}`;
    vai('modifica', { b: { ...nuovaBozza(r.categoria_id), testo: L.daCentesimi(r.ultima.centesimi), nota: r.ultima.nota, conto: r.ultima.conto || 'carta', data: giorno }, tutte: false, da: 'risparmio' });
  },
  nonQuesta(v) { messiViaLetti = [...messiViaLetti, v].slice(-60); try { localStorage.setItem('dindy-promemoria', JSON.stringify(messiViaLetti)); } catch { /* vale fino alla chiusura */ } disegna(); },
  apriCategoria(v) { const c = cat(v); ui.periodoHome = ui.periodo; vai('movimenti', { gruppo: c.gruppo, categoria: v, cerca: '', limite: 80, periodo: ui.rep.p, ritorno: 'report' }); },
  annulla: () => vai(ui.da || 'home'),
  tipo(v) { ui.b.tipo = v; disegna(); },
  // Quello che l'utente ha gia' scelto non si tocca: si riempie solo cio' che manca.
  usaProposta(i) {
    const p = ui.proposte[+i], b = ui.b;
    b.nota = p.nota;
    if (ui.vista === 'sistema') b.proposta = cat(p.categoria_id)?.archiviata ? null : p.categoria_id;
    else {
      if (!b.categoria_id && !cat(p.categoria_id)?.archiviata) b.categoria_id = p.categoria_id;
      if (!L.inCentesimi(b.testo)) Object.assign(b, { testo: L.daCentesimi(p.centesimi), fresca: true });
    }
    disegna();
  },
  tasto(v) { ui.b.testo = L.premi(ui.b.fresca && v !== '⌫' ? '0' : ui.b.testo, v); ui.b.fresca = false; disegna(); },
  conto() { ui.b.conto = ui.conto = ui.b.conto === 'contanti' ? 'carta' : 'contanti'; disegna(); },
  rimborso() { ui.b.da_rimborsare = !ui.b.da_rimborsare; disegna(); },
  categoria(v) { ui.b.categoria_id = v; ui.tutte = false; disegna(); },
  tutte() { ui.tutte = true; disegna(); },
  salva() {
    const b = ui.b, spesa = b.tipo === 'spesa', centesimi = L.inCentesimi(b.testo);
    if (!centesimi || (spesa && !b.categoria_id)) return;
    if (b.coppia && spesa) return azioni.salvaDiCoppia(b, centesimi, L.nomeComune(cat(b.categoria_id)));
    if (b.comune) { sinc(eliminaComune(b.comune)); b.id = null; }
    const rimb = spesa && b.da_rimborsare;
    const m = { id: b.id || crypto.randomUUID(), data: b.data, centesimi, tipo: b.tipo, categoria_id: spesa ? b.categoria_id : null, nota: b.nota.trim(), conto: b.conto || null, origine: b.origine || 'manuale', ...(b.negozio ? { negozio: b.negozio } : {}), da_rimborsare: rimb, rimborsata_il: rimb ? b.rimborsata_il : null };
    const p = salva(m);
    vai(ui.da || 'home');
    avviso(`${L.euro(centesimi)} ${spesa ? 'in ' + nomeCat(m.categoria_id) : 'di entrata'}`, b.id ? null : 'Annulla', () => { sinc(elimina(m.id)); disegna(); });
    sinc(p);
  },
  elimina() { if (ui.b.comune) { const id = ui.b.comune; vai(ui.da || 'home'); return azioni.togliComune(id); } const m = dati.movimenti.find((x) => x.id === ui.b.id); const p = elimina(m.id); vai(ui.da || 'home'); avviso('Movimento eliminato', 'Annulla', () => { sinc(salva(m)); disegna(); }); sinc(p); },
  eliminaRiga(v) { if (v.startsWith('c:')) return azioni.togliComune(v.slice(2)); const m = dati.movimenti.find((x) => x.id === v); const p = elimina(v); disegna(); avviso('Movimento eliminato', 'Annulla', () => { sinc(salva(m)); disegna(); }); sinc(p); },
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

async function conAttesa(fai) {
  Object.assign(ui, { occupato: true, errore: '' }); disegna();
  try { await fai(); } catch (e) { ui.errore = e.message; }
  ui.occupato = false; disegna();
}
async function registraCategoria(c) {
  ui.occupato = true; disegna();
  try { await salvaCategoria(c); ui.occupato = false; vai('portafogli'); } catch (e) { ui.occupato = false; ui.errore = e.message; disegna(); }
}

document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) azioni[b.dataset.a](b.dataset.v); });
function proponi(testo) {
  const b = ui.b, el = $('#proposte');
  if (!el) return;
  ui.proposte = L.completa(testo, dati.movimenti, b.tipo, b.categoria_id);
  el.innerHTML = ui.proposte.map((p, i) => `<button data-a="usaProposta" data-v="${i}"><i style="background:${colore(cat(p.categoria_id)?.gruppo)}">${icona(cat(p.categoria_id)?.icona || 'entrata', 20)}</i><span>${esc(p.nota)}</span><b class="num">${ui.vista === 'modifica' && !L.inCentesimi(b.testo) ? L.euro(p.centesimi) : ''}</b></button>`).join('');
}
// Uscendo dal campo l'elenco si chiude, ma con un attimo di ritardo: altrimenti sparirebbe sotto il dito.
document.addEventListener('focusout', (e) => { if (e.target.dataset?.c === 'nota') setTimeout(() => { const el = $('#proposte'); if (el && document.activeElement?.dataset?.c !== 'nota') el.innerHTML = ''; }, 300); });
document.addEventListener('input', (e) => {
  const c = e.target.dataset.c, v = e.target.value;
  if (c === 'nota') { ui.b.nota = v; proponi(v); }
  if (c === 'viaggio') ui.b.coppia.viaggio = v;
  if (c === 'miaParte') { ui.b.coppia.parte = v; ui.ricalcola?.(); }
  if (c === 'nomeCategoria') ui.c.nome = v;
  if (c === 'cerca') { ui.cerca = v; ui.limite = 80; $('#elenco').innerHTML = elenco(); }
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.c === 'data' && e.target.value) { ui.b.data = e.target.value; disegna(); }
  if (['da', 'a'].includes(e.target.dataset.c) && e.target.value) { const p = { ...ui.periodo, [e.target.dataset.c]: e.target.value }; ui.periodo = L.periodo('libero', p.da, p.a); ui.limite = 80; disegna(); }
  if (e.target.id === 'file' && e.target.files.length) {
    const file = [...e.target.files];
    Object.assign(ui, { occupato: true, errore: '', importato: null, avanza: null }); disegna();
    try { ui.importato = await importa(await Promise.all(file.map((f) => f.text())), (...a) => { ui.avanza = a; if (ui.vista === 'dati') disegna(); }); } catch (x) { ui.errore = x.message; }
    ui.occupato = false; disegna();
  }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (ui.occupato) return;
  if (e.target.dataset.f === 'categoria') { const { id, gruppo, icona: i } = ui.c; const nome = ui.c.nome.trim(); if (nome) registraCategoria({ ...(id ? { id } : {}), nome, gruppo, icona: i }); return; }
  if (['attivaCoppia', 'accettaInvito', 'affitto'].includes(e.target.dataset.f)) return azioni[e.target.dataset.f](Object.fromEntries(new FormData(e.target)));
  await inviaAccesso(e.target, ui, disegna);
  disegna();
});
const INDIETRO = { categoria: 'portafogli', collega: 'menu', report: 'menu', risparmio: 'menu', portafogli: 'menu', dati: 'menu' };
window.addEventListener('popstate', () => { if (!dati.utente || ui.vista === 'home') return; ui.vista = INDIETRO[ui.vista] || (ui.vista === 'modifica' && ui.da) || 'home'; disegna(); });
window.addEventListener('resize', () => { if (ui.vista === 'home') disegnaMappa(); });
window.addEventListener('online', () => dati.utente && sinc());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !dati.utente) return;
  // Se nel frattempo e' cambiato giorno, chi guardava il periodo corrente ritrova quello nuovo.
  const g = L.oggi(), p = ui.periodo;
  if (g !== ui.giornoVisto && p.da <= ui.giornoVisto && ui.giornoVisto <= p.a && !['tutto', 'libero'].includes(p.tipo)) ui.periodo = L.periodo(p.tipo, g);
  ui.giornoVisto = g; sinc();
});
ui.giornoVisto = L.oggi();

sb.auth.onAuthStateChange((evento, sessione) => {
  if (evento === 'PASSWORD_RECOVERY') { ui.recupero = true; ui.vista = 'accesso'; ui.modo = 'nuova'; }
  const u = sessione?.user;
  if (u && dati.utente?.id !== u.id) { apri({ id: u.id, email: u.email }); if (!ui.recupero) ui.vista = 'home'; disegna(); setTimeout(() => sinc(), 0); }
  else if (!u) { chiudi(); Object.assign(ui, { rep: null, vista: 'accesso', modo: ui.modo === 'nuova' ? 'entra' : ui.modo }); disegna(); }
  else if (evento === 'PASSWORD_RECOVERY') disegna();
});
if ('serviceWorker' in navigator) {
  // Tornando nell'app si cerca una versione nuova; quando e' pronta si propone di ricaricare, senza interrompere.
  const prima = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (prima) avviso('C’è una nuova versione di Dindy', 'Aggiorna', () => location.reload()); });
}
