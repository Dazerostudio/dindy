import test from 'node:test';
import assert from 'node:assert/strict';
import { leggiImporto as I, leggiPagamento as P, nomeLeggibile as N } from '../supabase/functions/pagamento/leggi.js';
test('importi in tutti i formati', () => {
  for (const [v, c] of [['12,50 €', 1250], ['€12.50', 1250], ['€ 1.234,56', 123456], ['1,234.56', 123456], [12.5, 1250], ['7', 700], ['1.234 €', 123400], ['0,07\u00a0€', 7], ['EUR 3,2', 320], ['3,20 euro', 320], ['25,93 EUR', 2593]]) { assert.equal(I(v).centesimi, c, String(v)); assert.equal(I(v).valuta, ''); }
  for (const v of ['', null, undefined, '0', '0,00 €', 'ciao']) assert.equal(I(v), null);
  assert.equal(I('$12.00').valuta, '$'); assert.equal(I('12,00 CHF').valuta, 'CHF'); assert.ok(I('-5,00 €').negativo);
});
test('pagamento completo, vuoto, in valuta', () => {
  const d = new Date('2026-12-31T23:30:00Z');
  assert.deepEqual(P({ ' Importo': '12,50 €', NEGOZIO: 'BAR  ROSSI & C.' }, d), { centesimi: 1250, storno: false, negozio: 'BAR ROSSI & C.', nome: 'Bar Rossi & C.', straniera: false, controlla: false, data: '2027-01-01', chiave: null });
  assert.equal(P({}).centesimi, null);
  assert.equal(P({ importo: '1', data: '2026-13-45' }, d).data, '2027-01-01');
  assert.match(P({ importo: '$5.00', negozio: 'Shop' }).nome, /da convertire/);
  assert.equal(N('Conad City'), 'Conad City');
});
