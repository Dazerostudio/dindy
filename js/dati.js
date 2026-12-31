// Dati: copia locale per aprire subito, coda per salvare anche senza rete, Supabase come archivio.
import { CATEGORIE_INIZIALI, daMonefy, quoteMie } from './logica.js';

const URL_BASE = 'https://zsvefpkkrwnrdnmqmurw.supabase.co';
// Chiave pubblicabile: e' fatta per stare nell'app, i dati sono protetti dalle regole del database.
const CHIAVE = 'sb_publishable_L_JwwBsZd1UTuWqjt3yh-Q_Es-di0Wy';
export const sb = window.supabase.createClient(URL_BASE, CHIAVE);

export const dati = { utente: null, categorie: [], movimenti: [], coda: [], collegamenti: null, coppia: null, comuni: [], invito: null, fino: null, interoIl: null, pronti: false };
const CAMPI_COMUNI = ['id', 'coppia_id', 'data', 'centesimi', 'nota', 'categoria', 'pagata_da', 'parte1', 'viaggio', 'affitto_mese', 'saldata_il'];
const CAMPI = ['id', 'data', 'centesimi', 'tipo', 'categoria_id', 'nota', 'conto', 'origine', 'chiave_import', 'da_rimborsare', 'rimborsata_il', 'negozio'];
const solo = (r) => Object.fromEntries(CAMPI.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
const ordina = () => dati.movimenti.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.creato_il || '').localeCompare(a.creato_il || '')));
// Le quote delle spese di coppia si mescolano alle personali solo qui, non vengono mai salvate come movimenti.
function componi() {
  const c = dati.coppia;
  dati.movimenti = [...dati.movimenti.filter((m) => !m.comune), ...(c?.attiva ? quoteMie(dati.comuni, c.io, dati.categorie) : [])];
  ordina();
}
const nomeCache = () => `dindy:${dati.utente.id}`;

function ricorda() {
  try { localStorage.setItem(nomeCache(), JSON.stringify({ categorie: dati.categorie, movimenti: dati.movimenti, coda: dati.coda, coppia: dati.coppia, comuni: dati.comuni, fino: dati.fino, interoIl: dati.interoIl })); }
  catch { try { localStorage.setItem(nomeCache(), JSON.stringify({ categorie: dati.categorie, movimenti: [], coda: dati.coda, fino: null })); } catch { /* memoria non disponibile */ } }
}

export function apri(utente) {
  dati.utente = utente;
  try { const c = JSON.parse(localStorage.getItem(nomeCache())); if (c) Object.assign(dati, c, { pronti: c.movimenti.length > 0 }); } catch { /* si riparte dal database */ }
}
export function chiudi() {
  if (dati.utente) try { localStorage.removeItem(nomeCache()); } catch { /* niente da togliere */ }
  Object.assign(dati, { utente: null, categorie: [], movimenti: [], coda: [], collegamenti: null, coppia: null, comuni: [], invito: null, fino: null, interoIl: null, pronti: false });
}

const senzaRete = (e, stato) => !stato || stato >= 500 || stato === 429 || stato === 401 || /fetch|network|load failed/i.test(e?.message || '');

async function svuotaCoda() {
  while (dati.coda.length) {
    const op = dati.coda[0];
    const t = sb.from(op.tabella || 'movimenti');
    const { error, status } = op.elimina ? await t.delete().eq('id', op.elimina) : await t.upsert(op.salva);
    if (error && senzaRete(error, status)) return { inAttesa: true };
    dati.coda.shift(); ricorda();
    if (error) return { errore: 'Una modifica non è stata accettata. Ho ricaricato i dati salvati.' };
  }
  return {};
}

// Il database manda solo cio' che e' cambiato dall'ultima volta; una volta a settimana si riparte da zero, per sicurezza.
const SETTIMANA = 7 * 86400000;
async function leggiNovita() {
  const intero = !dati.fino || !dati.interoIl || Date.now() - dati.interoIl > SETTIMANA;
  const { data, error } = await sb.rpc('novita', { p_dal: intero ? null : dati.fino, p_coppia: dati.coppia?.id || null });
  if (error) throw error;
  return data;
}
export function unisci(vecchie, nuove, eliminati, completo) {
  const righe = new Map(completo ? [] : vecchie.map((x) => [x.id, x]));
  for (const id of eliminati) righe.delete(id);
  for (const x of nuove) righe.set(x.id, x);
  return [...righe.values()];
}
function leggiCoppia(n) {
  const io = n.membri.find((m) => m.user_id === dati.utente.id), altro = n.membri.find((m) => m !== io);
  return io && n.coppia ? { ...n.coppia, io: io.posto, nome: io.nome, attiva: io.attiva, altro: altro.nome, email: altro.email, entrato: !!altro.user_id } : null;
}

let inCorso = null;
export function sincronizza() {
  // Le chiamate vicine si accodano: dopo quella in corso ne parte al massimo un'altra.
  if (inCorso) { inCorso.ancora = true; return inCorso.promessa; }
  const giro = { ancora: false };
  inCorso = giro;
  giro.promessa = (async () => {
    let esito;
    do {
      giro.ancora = false;
      try {
        esito = await svuotaCoda();
        if (esito.inAttesa) continue;
        let n = await leggiNovita();
        if (!n.categorie.length) {
          const { error } = await sb.from('categorie').upsert(CATEGORIE_INIZIALI, { onConflict: 'user_id,nome', ignoreDuplicates: true });
          if (error) throw error;
          n = await leggiNovita();
        }
        if (!dati.utente) return {};
        dati.categorie = n.categorie.sort((a, b) => a.ordine - b.ordine);
        // Se intanto e' stata segnata un'altra spesa, prima si invia quella e poi si rilegge.
        if (dati.coda.length) { giro.ancora = true; continue; }
        dati.movimenti = unisci(dati.movimenti.filter((m) => !m.comune), n.movimenti, n.eliminati, n.completo);
        dati.coppia = leggiCoppia(n); dati.invito = n.invito || null;
        dati.comuni = dati.coppia ? unisci(dati.comuni, n.comuni, n.eliminati, n.comuni_completi) : [];
        dati.fino = n.adesso; if (n.completo) dati.interoIl = Date.now();
        componi();
        dati.pronti = true; ricorda();
      } catch { esito = { inAttesa: true }; }
    } while (giro.ancora && !esito.inAttesa);
    return esito;
  })().finally(() => { inCorso = null; });
  return giro.promessa;
}

export function salva(m) {
  const i = dati.movimenti.findIndex((x) => x.id === m.id);
  const riga = { creato_il: new Date().toISOString(), ...(i >= 0 ? dati.movimenti[i] : {}), ...m };
  if (i >= 0) dati.movimenti[i] = riga; else dati.movimenti.push(riga);
  ordina(); dati.coda.push({ salva: solo(riga) }); ricorda();
  return sincronizza();
}
export function elimina(id) {
  dati.movimenti = dati.movimenti.filter((x) => x.id !== id);
  dati.coda.push({ elimina: id }); ricorda();
  return sincronizza();
}

export function salvaComune(c) {
  const i = dati.comuni.findIndex((x) => x.id === c.id);
  const riga = { creato_il: new Date().toISOString(), coppia_id: dati.coppia.id, nota: '', viaggio: '', affitto_mese: null, saldata_il: null, ...(i >= 0 ? dati.comuni[i] : {}), ...c };
  if (i >= 0) dati.comuni[i] = riga; else dati.comuni.push(riga);
  componi(); dati.coda.push({ tabella: 'comuni', salva: Object.fromEntries(CAMPI_COMUNI.map((k) => [k, riga[k]])) }); ricorda();
  return sincronizza();
}
export function eliminaComune(id) {
  dati.comuni = dati.comuni.filter((x) => x.id !== id);
  componi(); dati.coda.push({ tabella: 'comuni', elimina: id }); ricorda();
  return sincronizza();
}
const ERRORI = { email: 'Controlla l’email: deve essere quella dell’altra persona.', esiste: 'Hai già un conto di coppia.', invito: 'L’invito non c’è più.', occupata: 'L’altra persona è già entrata: puoi solo spegnere il conto.' };
export async function coppia(azione, valori = {}) {
  const { error } = azione === 'attiva' ? await sb.from('membri').update({ attiva: valori.attiva }).eq('user_id', dati.utente.id) : azione === 'affitto' ? await sb.from('coppie').update(valori).eq('id', dati.coppia.id) : await sb.rpc(azione, valori);
  if (error) throw new Error(ERRORI[Object.keys(ERRORI).find((k) => error.message === k)] || 'Non è andata a buon fine. Controlla la connessione e riprova.');
  await sincronizza();
}

export async function salvaCategoria(c) {
  const { id, ...campi } = c;
  const { error } = id ? await sb.from('categorie').update(campi).eq('id', id) : await sb.from('categorie').insert({ ...campi, ordine: Math.max(0, ...dati.categorie.map((x) => x.ordine)) + 10 });
  if (error) throw new Error(error.code === '23505' ? 'Hai già una categoria con questo nome.' : 'Categoria non salvata. Controlla la connessione e riprova.');
  await sincronizza();
}

// --- Collegamenti per i pagamenti automatici: nel database resta solo l'impronta del codice ---
export async function leggiCollegamenti() {
  const { data, error } = await sb.from('collegamenti').select('id,tipo,creato_il,ultimo_uso').order('creato_il');
  if (error) throw new Error('Non riesco a leggere i collegamenti. Controlla la connessione.');
  dati.collegamenti = data;
}
export async function creaCollegamento(tipo) {
  const codice = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(30)))).replace(/\+/g, '-').replace(/\//g, '_');
  const impronta = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codice)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { error } = await sb.from('collegamenti').insert({ tipo, impronta });
  if (error) throw new Error('Collegamento non creato. Controlla la connessione e riprova.');
  await leggiCollegamenti();
  return `${URL_BASE}/functions/v1/pagamento?codice=${codice}`;
}
export async function scollega(id) {
  const { error } = await sb.from('collegamenti').delete().eq('id', id);
  if (error) throw new Error('Collegamento non rimosso. Controlla la connessione e riprova.');
  await leggiCollegamenti();
}

export async function importa(testi, avanza = () => {}) {
  const righe = testi.flatMap(daMonefy);
  const mancano = CATEGORIE_INIZIALI.filter((c) => righe.some((r) => r.categoria === c.nome) && !dati.categorie.some((x) => x.nome === c.nome));
  if (mancano.length) {
    const { error } = await sb.from('categorie').upsert(mancano, { onConflict: 'user_id,nome', ignoreDuplicates: true });
    if (error) throw new Error('Importazione non riuscita. Controlla la connessione e riprova.');
    await sincronizza();
  }
  const id = new Map(dati.categorie.map((c) => [c.nome, c.id]));
  let nuove = 0;
  for (let i = 0; i < righe.length; i += 400) {
    const blocco = righe.slice(i, i + 400).map(({ categoria, ...r }) => ({ ...r, categoria_id: categoria ? id.get(categoria) : null }));
    const { data, error } = await sb.from('movimenti').upsert(blocco, { onConflict: 'user_id,chiave_import', ignoreDuplicates: true }).select('id');
    if (error) throw new Error('Importazione interrotta. Riprova: le spese già importate non verranno duplicate.');
    nuove += data.length;
    avanza(Math.min(i + 400, righe.length), righe.length);
  }
  await sincronizza();
  return { nuove, presenti: righe.length - nuove };
}
