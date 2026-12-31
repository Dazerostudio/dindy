// Conto di coppia: schermata, impostazioni nel Portafogli e scelte quando si aggiunge una spesa.
import * as L from './logica.js';
import { icona } from './icone.js';
import { dati, salvaComune, eliminaComune, elimina, coppia as chiama } from './dati.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const numero = (v) => L.inCentesimi(String(v || '').trim().replace('.', ','));
const cat = (nome) => L.trovaCategoria(nome, dati.categorie);
const colore = (nome) => L.GRUPPI.find((g) => g.id === cat(nome)?.gruppo)?.colore || '#DCE1EC';
const nome = (posto) => (posto === dati.coppia.io ? 'Tu' : dati.coppia.altro);
const meseOra = () => L.oggi().slice(0, 7), nomeM = (m) => L.nomeMese(m, L.oggi().slice(0, 4)).toLowerCase();

export const selettore = (qui) => (dati.coppia?.attiva ? `<div class="scelta intera" role="group" aria-label="Quali spese">${[['home', 'Mie'], ['coppia', 'Coppia']].map(([v, t]) => `<button data-a="vai" data-v="${v}" aria-pressed="${v === qui}">${t}</button>`).join('')}</div>` : '');
export const strisciaCoppia = () => (dati.invito ? `<button class="striscia forte" data-a="vai" data-v="portafogli"><span><b>${esc(dati.invito)} ti invita nel conto di coppia</b><span class="piccolo">Le tue spese personali restano solo tue</span></span><span class="link">Apri</span></button>` : '');

export function vistaCoppia(ui) {
  const c = dati.coppia, io = c.io, l = [...dati.comuni].sort((a, b) => (b.data + (b.creato_il || '')).localeCompare(a.data + (a.creato_il || ''))), s = L.saldo(l, io), aperte = l.filter((x) => !x.saldata_il), viaggi = new Map();
  for (const x of l) if (x.viaggio) viaggi.set(x.viaggio, [...(viaggi.get(x.viaggio) || []), x]);
  const mostra = ui.viaggio ? viaggi.get(ui.viaggio) || [] : l, mesi = new Map();
  for (const x of mostra.slice(0, ui.limite)) mesi.set(x.data.slice(0, 7), [...(mesi.get(x.data.slice(0, 7)) || []), x]);
  // Un mese gia' segnato mostra i suoi numeri, anche se dopo l'importo e' cambiato.
  const segnato = l.find((x) => x.affitto_mese === meseOra()), f = segnato || (c.affitto_centesimi ? { centesimi: c.affitto_centesimi, parte1: c.affitto_parte1, pagata_da: c.affitto_da } : null), pagoIo = f?.pagata_da === io, mia = f && L.miaParte(f, io);
  const affitto = !f ? '' : `<div class="ricordo"><h2>${esc(segnato?.nota || `${c.affitto_nome} di ${nomeM(meseOra())}`)}</h2><p>${L.euro(f.centesimi)}, ${pagoIo ? `paghi tu. ${esc(c.altro)} ti dà ${L.euro(f.centesimi - mia)}` : `paga ${esc(c.altro)}. La tua parte è ${L.euro(mia)}`}.</p>${!segnato ? '<div class="uno"><button class="primario" data-a="segnaAffitto">Segna il pagamento</button></div>' : segnato.saldata_il ? `<p><b>Tutto a posto:</b> saldato ${L.nomeGiorno(segnato.saldata_il).toLowerCase()}.</p>` : `<div class="uno"><button class="primario" data-a="salda" data-v="${segnato.id}">${pagoIo ? `${esc(c.altro)} mi ha dato la sua parte` : `Ho dato ${L.euro(mia)} a ${esc(c.altro)}`}</button></div>`}</div>`;
  const riga = (x) => `<div class="scorri"><button class="voce" data-a="apri" data-v="c:${x.id}"><span class="q" style="background:${colore(x.categoria)}">${icona(cat(x.categoria)?.icona, 23)}</span><span class="t"><b>${esc(x.nota || x.categoria)}</b><span class="piccolo">${x.pagata_da === io ? 'Hai pagato tu' : `Ha pagato ${esc(c.altro)}`}, tua parte ${L.euro(L.miaParte(x, io))}${x.saldata_il ? ', saldata' : ''}</span></span><span class="num">${L.euro(x.centesimi)}</span></button><button class="via" data-a="togliComune" data-v="${x.id}" aria-label="Elimina ${esc(x.nota || x.categoria)}">Elimina</button></div>`;
  return `<div class="pagina"><div class="testa"><b style="font-weight:600">Con ${esc(c.altro)}</b><button class="icona" style="margin-right:-10px" data-a="vai" data-v="menu" aria-label="Menu">${icona('menu', 24)}</button></div>${selettore('coppia')}
    <div><p class="muto">${s > 0 ? `${esc(c.altro)} ti deve` : s < 0 ? `Devi a ${esc(c.altro)}` : aperte.length ? 'I conti si pareggiano' : 'Siete pari'}</p><h1 class="totale">${L.euro(Math.abs(s))}</h1></div>
    ${aperte.length > 1 ? '<button class="secondario" data-a="saldaTutto">Segna tutto come saldato</button>' : ''}
    ${affitto}
    ${viaggi.size ? `<h2>Viaggi</h2><div class="fila">${[...viaggi].map(([v, xs]) => `<button class="pasticca" data-a="filtroViaggio" data-v="${esc(v)}" aria-pressed="${ui.viaggio === v}">${icona('aereo', 18)}${esc(v)}, ${L.euroTondo(xs.reduce((t, x) => t + x.centesimi, 0))}</button>`).join('')}</div>` : ''}
    ${ui.viaggio && mostra.length ? `<p class="muto">${esc(ui.viaggio)}: in tutto ${L.euro(mostra.reduce((t, x) => t + x.centesimi, 0))}, la tua parte è ${L.euro(mostra.reduce((t, x) => t + L.miaParte(x, io), 0))}.</p>` : ''}
    <div class="elenco" style="flex:1">${[...mesi].map(([m, xs]) => `<div class="giorno"><div><h3>${L.nomeMese(m, L.oggi().slice(0, 4))}</h3><span>${L.euro(xs.reduce((t, x) => t + x.centesimi, 0))}</span></div>${xs.map(riga).join('')}</div>`).join('') || '<p class="muto">Qui trovate le spese che dividete. Aggiungi la prima: scegli chi ha pagato e come si divide.</p>'}${mostra.length > ui.limite ? '<button class="secondario" data-a="altreComuni">Mostra altre</button>' : ''}</div></div>
    <div class="fascia"><button class="grande" data-a="nuova">${icona('piu', 28)}Spesa di coppia</button></div>`;
}

export const bozzaCoppia = () => ({ pagata_da: dati.coppia.io, modo: 'meta', parte: '', viaggio: '', saldata_il: null, affitto_mese: null });
const parteDi = (b, cent) => L.dividi(cent, b.coppia.modo, b.coppia.pagata_da, dati.coppia.io, numero(b.coppia.parte));
const riepilogo = (b, cent) => { const p = numero(b.coppia.parte), io = dati.coppia.io, mia = io === 1 ? parteDi(b, cent) : cent - parteDi(b, cent); return !cent ? 'Scrivi prima l’importo.' : b.coppia.modo === 'parte' && p > cent ? 'La tua parte è più alta della spesa.' : `Tu ${L.euro(mia)}, ${esc(dati.coppia.altro)} ${L.euro(cent - mia)}.`; };
export function sceltaCoppia(b, cent) {
  const c = dati.coppia, d = b.coppia, viaggi = [...new Set(dati.comuni.filter((x) => x.viaggio).sort((x, y) => y.data.localeCompare(x.data)).map((x) => x.viaggio))].slice(0, 3), chi = (p) => (p === c.io ? 'Io' : c.altro), altro = d.pagata_da === c.io ? `Tutta di ${c.altro}` : 'Tutta mia';
  const scelta = (a, v, t, si) => `<button class="pasticca" data-a="${a}" data-v="${esc(v)}" aria-pressed="${si}">${esc(t)}</button>`;
  return `<div class="esito"><div class="riga2"><b>Ha pagato</b><div class="fila">${[c.io, 3 - c.io].map((p) => scelta('chiPaga', p, chi(p), d.pagata_da === p)).join('')}</div></div>
    <div class="riga2"><b>Si divide</b><div class="fila">${[['meta', 'A metà'], ['altro', altro], ['parte', 'Scegli']].map(([v, t]) => scelta('comeDivide', v, t, d.modo === v)).join('')}</div></div>
    ${d.modo === 'parte' ? `<label class="etichetta">La tua parte, in euro<input class="campo" style="background:#fff" data-c="miaParte" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(d.parte)}"></label>` : ''}
    <p id="riepilogo">${riepilogo(b, cent)}</p>
    <label class="etichetta">Viaggio<input class="campo" style="background:#fff" data-c="viaggio" maxlength="60" autocomplete="off" placeholder="Solo se fa parte di un viaggio" value="${esc(d.viaggio)}"></label>
    ${viaggi.length && !d.viaggio ? `<div class="fila">${viaggi.map((v) => scelta('scegliViaggio', v, v, false)).join('')}</div>` : ''}</div>`;
}

export function blocchiCoppia(ui) {
  const c = dati.coppia, err = ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : '', campo = (n, t, extra = '') => `<label class="etichetta">${t}<input class="campo" style="background:#fff" name="${n}" required maxlength="40" autocomplete="off" ${extra}></label>`, fermo = ui.occupato ? 'disabled' : '';
  if (dati.invito) return `<form class="esito" data-f="accettaInvito"><h2>${esc(dati.invito)} ti invita nel conto di coppia</h2><p>Vedrete insieme solo le spese segnate come di coppia. Le tue personali restano solo tue.</p>${campo('nome', 'Il tuo nome')}${err}<button class="primario" ${fermo}>Entra</button></form>`;
  const levetta = (acceso, testo) => `<button class="levetta" type="button" role="switch" aria-checked="${acceso}" data-a="levettaCoppia" ${fermo}><span><b>Conto di coppia</b><span class="piccolo">${testo}</span></span><i></i></button>`;
  if (!c) return `<div class="esito">${levetta(!!ui.formCoppia, 'Per dividere affitto o mutuo, viaggi e altre spese')}${ui.formCoppia ? `<form class="modulo" data-f="attivaCoppia">${campo('nome', 'Il tuo nome')}${campo('altro', 'Il nome dell’altra persona')}${campo('email', 'La sua email', 'type="email" maxlength="200" autocapitalize="off"')}${err}<button class="primario" ${fermo}>Attiva</button><p class="piccolo">Userà questa email per creare il suo account. Vedrà solo le spese di coppia.</p></form>` : ''}</div>`;
  const tuo = c.io === 1 ? c.affitto_parte1 : c.affitto_centesimi - c.affitto_parte1;
  return `<div class="esito">${levetta(c.attiva, c.attiva ? `Con ${esc(c.altro)}` : 'Spento. Le spese già segnate sono al sicuro')}${!c.attiva ? err : `
    ${c.entrato ? '' : `<p>Manca ancora ${esc(c.altro)}: deve aprire Dindy e creare un account con <b>${esc(c.email)}</b>.</p><button class="primario" data-a="mandaInvito">Manda l’invito</button><button class="link" data-a="annullaCoppia">Annulla il conto di coppia</button>`}
    <form class="modulo" data-f="affitto"><h2>Spesa fissa della casa</h2><p class="piccolo">Affitto, mutuo o altro. Se la cambi vale da qui in avanti: i mesi già segnati restano com’erano.</p><label class="etichetta">Nome<input class="campo" style="background:#fff" name="nome" maxlength="30" required autocomplete="off" value="${esc(c.affitto_nome)}"></label><div class="date"><label class="etichetta">In tutto, €<input class="campo" style="background:#fff" name="totale" inputmode="decimal" autocomplete="off" placeholder="Nessuno" value="${c.affitto_centesimi ? L.daCentesimi(c.affitto_centesimi) : ''}"></label><label class="etichetta">La tua parte, €<input class="campo" style="background:#fff" name="parte" inputmode="decimal" autocomplete="off" placeholder="La metà" value="${c.affitto_centesimi ? L.daCentesimi(tuo) : ''}"></label></div>
    <label class="etichetta">Lo paga<select class="campo" style="background:#fff" name="chi">${[c.io, 3 - c.io].map((p) => `<option value="${p}" ${c.affitto_da === p ? 'selected' : ''}>${p === c.io ? 'Io' : esc(c.altro)}</option>`).join('')}</select></label>${err}<button class="secondario" style="background:#fff" ${fermo}>Salva</button></form>`}</div>`;
}

export const azioniCoppia = (ui, { vai, disegna, avviso, sinc, conAttesa }) => {
  ui.ricalcola = () => { const cent = L.inCentesimi(ui.b.testo), el = document.querySelector('#riepilogo'); if (el) el.innerHTML = riepilogo(ui.b, cent); const s = document.querySelector('[data-a=salva]'); if (s) s.disabled = !cent || !ui.b.categoria_id || numero(ui.b.coppia.parte) > cent; };
  const salda = (l, giorno) => { let p; for (const x of l) p = salvaComune({ id: x.id, saldata_il: giorno }); return p; };
  return {
    diCoppia() { ui.b.coppia = ui.b.coppia ? null : bozzaCoppia(); if (ui.b.coppia) ui.b.da_rimborsare = false; disegna(); },
    chiPaga(v) { ui.b.coppia.pagata_da = +v; disegna(); },
    comeDivide(v) { ui.b.coppia.modo = v; disegna(); if (v === 'parte') document.querySelector('[data-c=miaParte]').focus(); },
    scegliViaggio(v) { ui.b.coppia.viaggio = v; disegna(); },
    filtroViaggio(v) { ui.viaggio = ui.viaggio === v ? null : v; disegna(); },
    altreComuni() { ui.limite += 200; disegna(); },
    apriComune(id) {
      const x = dati.comuni.find((c) => c.id === id); if (!x) return;
      const io = dati.coppia.io, modo = L.modoDi(x, io);
      vai('modifica', { b: { id: x.id, comune: x.id, testo: L.daCentesimi(x.centesimi), fresca: true, tipo: 'spesa', data: x.data, conto: 'carta', nota: x.nota, da_rimborsare: false, rimborsata_il: null, categoria_id: cat(x.categoria)?.id || null, coppia: { pagata_da: x.pagata_da, modo, parte: modo === 'parte' ? L.daCentesimi(L.miaParte(x, io)) : '', viaggio: x.viaggio, saldata_il: x.saldata_il, affitto_mese: x.affitto_mese } }, tutte: false, da: ui.vista });
    },
    salvaDiCoppia(b, centesimi, categoria) {
      const d = b.coppia, id = b.comune || crypto.randomUUID();
      let p = salvaComune({ id, data: b.data, centesimi, nota: b.nota.trim(), categoria, pagata_da: d.pagata_da, parte1: parteDi(b, centesimi), viaggio: d.viaggio.trim(), affitto_mese: d.affitto_mese, saldata_il: d.saldata_il });
      // Una spesa personale che diventa di coppia non deve restare anche fra le personali.
      if (b.id && !b.comune) p = elimina(b.id);
      vai(ui.da || 'home'); avviso(`${L.euro(centesimi)} di coppia, tua parte ${L.euro(L.miaParte({ centesimi, parte1: parteDi(b, centesimi) }, dati.coppia.io))}`); sinc(p);
    },
    togliComune(id) { const x = dati.comuni.find((c) => c.id === id), p = eliminaComune(id); disegna(); avviso('Spesa di coppia eliminata', 'Annulla', () => { sinc(salvaComune(x)); disegna(); }); sinc(p); },
    segnaAffitto() { const c = dati.coppia, m = meseOra(), p = salvaComune({ id: crypto.randomUUID(), data: L.oggi(), centesimi: c.affitto_centesimi, nota: `${c.affitto_nome} di ${L.MESI[+m.slice(5) - 1]}`, categoria: 'Affitto', pagata_da: c.affitto_da, parte1: c.affitto_parte1, affitto_mese: m }); disegna(); sinc(p); },
    salda(id) { const x = dati.comuni.find((c) => c.id === id), p = salda([x], L.oggi()); disegna(); avviso('Segnato come saldato', 'Annulla', () => { sinc(salda([x], null)); disegna(); }); sinc(p); },
    saldaTutto() { const l = dati.comuni.filter((x) => !x.saldata_il), p = salda(l, L.oggi()); disegna(); avviso(`${l.length} spese saldate`, 'Annulla', () => { sinc(salda(l, null)); disegna(); }); sinc(p); },
    levettaCoppia() { if (!dati.coppia) { ui.formCoppia = !ui.formCoppia; ui.errore = ''; disegna(); } else conAttesa(() => chiama('attiva', { attiva: !dati.coppia.attiva })); },
    attivaCoppia: (v) => conAttesa(async () => { await chiama('attiva_coppia', { p_nome: v.nome, p_email: v.email, p_altro: v.altro }); ui.formCoppia = false; }),
    accettaInvito: (v) => conAttesa(() => chiama('accetta_invito', { p_nome: v.nome })),
    annullaCoppia() { if (dati.comuni.length) return avviso('Prima elimina le spese di coppia, oppure spegni il conto.'); conAttesa(() => chiama('annulla_coppia')); },
    affitto: (v) => conAttesa(async () => {
      const tot = numero(v.totale), mia = v.parte.trim() ? numero(v.parte) : Math.round(tot / 2);
      if (mia > tot) throw new Error('La tua parte non può superare il totale.');
      const nome = { affitto_nome: v.nome.trim() || 'Affitto' };
      await chiama('affitto', tot ? { ...nome, affitto_centesimi: tot, affitto_da: +v.chi, affitto_parte1: dati.coppia.io === 1 ? mia : tot - mia } : { ...nome, affitto_centesimi: null, affitto_parte1: 0 });
      avviso(`${nome.affitto_nome}: modifiche salvate`);
    }),
    async mandaInvito() {
      const testo = `Ti aspetto su Dindy, per dividere le nostre spese. Apri ${location.origin}${location.pathname} con Safari e tocca “Crea account” usando l’email ${dati.coppia.email}. Poi dal menu entra in Portafogli e accetta l’invito.`;
      if (navigator.share) { try { await navigator.share({ text: testo }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(testo); avviso('Invito copiato'); } catch { avviso('Copia non riuscita. Riprova.'); }
    },
  };
};
