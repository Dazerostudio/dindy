import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { leggiPagamento } from '../supabase/functions/pagamento/leggi.js';

const ORA = Date.parse('2026-12-30T10:00:00Z');
function ambiente(posta) {
  const stato = { fatte: null, inviati: [], saluti: 0, trigger: 0, log: [], codice: 200 };
  const c = vm.createContext({ Date, JSON, Set, String, Number, Error,
    Gmail: { Users: { Messages: { list: () => ({ messages: posta.map((m) => ({ id: m.id })).reverse() }), get: (_, id) => posta.find((m) => m.id === id) } } },
    Utilities: { formatDate: (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(d) }, Logger: { log: (x) => stato.log.push(x) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => stato[k] ?? null, setProperty: (k, v) => { assert.ok(v.length < 9000, 'memoria troppo grande'); stato[k] = v; } }) },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => { stato.trigger++; } }) }) }) },
    UrlFetchApp: { fetch: (_, o) => { const d = JSON.parse(o.payload); if (!Object.keys(d).length) stato.saluti++; if (Object.keys(d).length && stato.codice === 200) stato.inviati.push(d); return { getResponseCode: () => stato.codice, getContentText: () => 'x' }; } } });
  vm.runInContext(readFileSync(new URL('../script/paypal.txt', import.meta.url), 'utf8'), c);
  return { c, stato };
}
const m = (id, snippet, giorni = 0) => ({ id, snippet, internalDate: String(ORA + giorni * 86400000) });

test('ricevute riconosciute e ignorate', () => {
  const { c } = ambiente([]);
  const l = (s) => c.leggi(m('x', s));
  let p = l('Mario, hai inviato un pagamento. Ciao Mario Hai pagato 1.234,50 € EUR a NEGOZIO SERVICES ITA... Commerciante NEGOZIO');
  assert.equal(p.negozio, 'NEGOZIO SERVICES ITA'); assert.equal(leggiPagamento(p).centesimi, 123450); assert.equal(p.persona, false); assert.equal(p.data, '2026-12-30');
  p = l('ecco la tua ricevuta. Ciao Hai inviato 22,50 € EUR a Luca D&#39;Angelo Dettagli transazione'); assert.equal(p.negozio, "Luca D'Angelo"); assert.equal(p.persona, true);
  p = l('è stato elaborato Hai inviato un pagamento di €22,32 EUR a Taxi Payments BV (support@example.com) il gior'); assert.equal(leggiPagamento(p).centesimi, 2232); assert.equal(p.conferma, true); assert.equal(p.negozio, 'Taxi Payments BV');
  assert.equal(leggiPagamento(l('Hai autorizzato un pagamento di $10,00 USD a Shop Commerciante')).straniera, true);
  for (const s of ['Anna ti ha inviato 13,00 € EUR Dettagli', 'Hai effettuato un pagamento di 56,60 € EUR per il tuo piano Paga in 3 rate', 'Hai aggiunto 2,99 € EUR al tuo conto PayPal', 'Il tuo rimborso di 26,71 € EUR da parte di X']) assert.equal(l(s), null, s);
});
test('parte da adesso, non ripete, salta le conferme doppie, riprova dopo un errore', () => {
  const posta = [m('1', 'Hai pagato 5,00 € EUR a Vecchio Commerciante')];
  const { c, stato } = ambiente(posta);
  c.avvia(); c.controlla(); assert.equal(stato.trigger, 1); assert.equal(stato.inviati.length, 0);
  posta.push(m('2', 'Hai autorizzato un pagamento di 22,32 € EUR a Taxi Payments BV Commerciante', 0), m('3', 'Hai inviato un pagamento di €22,32 EUR a Taxi Payments BV (a@b)', 2), m('4', 'Hai inviato 10,00 € EUR a Luca Dettagli', 2));
  c.controlla(); c.controlla(); assert.deepEqual(stato.inviati.map((x) => x.id), ['2', '4']); assert.equal(stato.inviati[1].controlla, true);
  posta.push(m('5', 'Hai pagato 1,00 € EUR a Sosta Commerciante', 3)); stato.codice = 500; assert.throws(() => c.controlla()); stato.codice = 200; c.controlla(); assert.equal(stato.inviati.at(-1).id, '5');
  for (let i = 10; i < 200; i++) posta.push(m('1a2c43df3e64' + i, 'Hai autorizzato un pagamento di 1,00 € EUR a Negozio Lungo Commerciante', 3)); c.controlla();
});
test('un saluto al giorno all\'archivio, anche senza ricevute', () => {
  const { c, stato } = ambiente([]);
  c.controlla(); c.controlla(); assert.equal(stato.saluti, 1);
  stato.saluto = String(Date.now() - 21 * 3600000); c.controlla(); assert.equal(stato.saluti, 2); assert.equal(stato.inviati.length, 0);
  stato.saluto = '0'; stato.codice = 540; assert.throws(() => c.controlla(), /pausa/);
});
