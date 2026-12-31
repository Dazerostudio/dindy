// Riceve un pagamento e lo segna in Dindy. Chi chiama si riconosce dal codice personale, revocabile dall'app.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { leggiPagamento } from './leggi.js';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const testo = (t: string, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
const euro = (c: number) => new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, useGrouping: 'always' } as Intl.NumberFormatOptions).format(c / 100) + ' €';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return testo('Dindy: nel comando rapido scegli il metodo POST.', 405);
  const codice = new URL(req.url).searchParams.get('codice') || '';
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(codice)) return testo('Dindy: indirizzo incompleto. Copialo di nuovo dalle Impostazioni.', 401);
  const crudo = await req.text();
  if (crudo.length > 5000) return testo('Dindy: richiesta troppo lunga.', 413);
  let corpo: Record<string, unknown> = {};
  try { corpo = JSON.parse(crudo); } catch { corpo = Object.fromEntries(new URLSearchParams(crudo)); }
  const p = leggiPagamento(corpo);
  const impronta = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codice)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { data, error } = await sb.rpc('registra_pagamento', { p_impronta: impronta, p_centesimi: p.storno ? null : p.centesimi, p_negozio: p.negozio || null, p_nome: p.nome, p_data: p.data, p_chiave: p.chiave, p_controlla: p.controlla });
  if (error) { console.error(error.code, error.message); return testo('Dindy: pagamento non salvato, segnalo a mano.', 500); }
  if (data.esito === 'codice') return testo('Dindy: collegamento non più valido. Creane uno nuovo dalle Impostazioni.', 401);
  if (data.esito === 'vuoto') return testo(p.storno ? 'Dindy: sembra un rimborso, non l’ho segnato.' : `Dindy: pagamento${p.nome ? ' da ' + p.nome : ''} arrivato senza importo. Aggiungilo a mano.`);
  if (data.esito === 'doppio') return testo('Dindy: già segnato.');
  return testo(`${euro(p.centesimi!)}${data.nome ? ' da ' + data.nome : ''}. ${data.categoria ? 'Segnato in ' + data.categoria : 'Da sistemare in Dindy'}.`);
});
