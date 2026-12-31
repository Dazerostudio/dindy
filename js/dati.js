// Dati: copia locale per aprire subito, coda per salvare anche senza rete, Supabase come archivio.
import { CATEGORIE_INIZIALI, daMonefy } from './logica.js';

const URL_BASE = 'https://zsvefpkkrwnrdnmqmurw.supabase.co';
// Chiave pubblicabile: e' fatta per stare nell'app, i dati sono protetti dalle regole del database.
const CHIAVE = 'sb_publishable_L_JwwBsZd1UTuWqjt3yh-Q_Es-di0Wy';
export const sb = window.supabase.createClient(URL_BASE, CHIAVE);

export const dati = { utente: null, categorie: [], movimenti: [], coda: [], collegamenti: null, pronti: false };
const CAMPI = ['id', 'data', 'centesimi', 'tipo', 'categoria_id', 'nota', 'conto', 'origine', 'chiave_import', 'da_rimborsare', 'rimborsata_il', 'negozio'];
const LEGGI = CAMPI.join(',') + ',creato_il';
const solo = (r) => Object.fromEntries(CAMPI.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
const ordina = () => dati.movimenti.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (b.creato_il || '').localeCompare(a.creato_il || '')));
const nomeCache = () => `dindy:${dati.utente.id}`;

function ricorda() {
  try { localStorage.setItem(nomeCache(), JSON.stringify({ categorie: dati.categorie, movimenti: dati.movimenti, coda: dati.coda })); }
  catch { try { localStorage.setItem(nomeCache(), JSON.stringify({ categorie: dati.categorie, movimenti: [], coda: dati.coda })); } catch { /* memoria non disponibile */ } }
}

export function apri(utente) {
  dati.utente = utente;
  try { const c = JSON.parse(localStorage.getItem(nomeCache())); if (c) Object.assign(dati, c, { pronti: c.movimenti.length > 0 }); } catch { /* si riparte dal database */ }
}
export function chiudi() {
  if (dati.utente) try { localStorage.removeItem(nomeCache()); } catch { /* niente da togliere */ }
  Object.assign(dati, { utente: null, categorie: [], movimenti: [], coda: [], collegamenti: null, pronti: false });
}

const senzaRete = (e, stato) => !stato || stato >= 500 || stato === 429 || stato === 401 || /fetch|network|load failed/i.test(e?.message || '');

async function svuotaCoda() {
  while (dati.coda.length) {
    const op = dati.coda[0];
    const t = sb.from('movimenti');
    const { error, status } = op.elimina ? await t.delete().eq('id', op.elimina) : await t.upsert(op.salva);
    if (error && senzaRete(error, status)) return { inAttesa: true };
    dati.coda.shift(); ricorda();
    if (error) return { errore: 'Una modifica non è stata accettata. Ho ricaricato i dati salvati.' };
  }
  return {};
}

async function tutti(tabella, campi) {
  const righe = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await sb.from(tabella).select(campi).order('id').range(da, da + 999);
    if (error) throw error;
    righe.push(...data);
    if (data.length < 1000) return righe;
  }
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
        let cat = await tutti('categorie', 'id,nome,gruppo,icona,ordine,archiviata');
        if (!cat.length) {
          const { error } = await sb.from('categorie').upsert(CATEGORIE_INIZIALI, { onConflict: 'user_id,nome', ignoreDuplicates: true });
          if (error) throw error;
          cat = await tutti('categorie', 'id,nome,gruppo,icona,ordine,archiviata');
        }
        const mov = await tutti('movimenti', LEGGI);
        if (!dati.utente) return {};
        dati.categorie = cat.sort((a, b) => a.ordine - b.ordine);
        if (!dati.coda.length) { dati.movimenti = mov; ordina(); } else giro.ancora = true;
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
