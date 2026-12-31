import test from 'node:test';
import assert from 'node:assert/strict';
import { confronta, daRicordare, mancanti, riducibili } from '../js/analisi.js';
const cat = [{ id: 'a', nome: 'Affitto', gruppo: 'casa' }, { id: 'r', nome: 'Ristorante', gruppo: 'tempo' }];
let n = 0;
const m = (data, euro, categoria_id = 'r', nota = '') => ({ id: n++, data, centesimi: euro * 100, tipo: 'spesa', categoria_id, nota });

test('il mese in corso si confronta a parita\' di giorni', () => {
  const ms = [m('2026-11-05', 10), m('2026-11-25', 90), m('2026-12-05', 30)];
  const r = confronta(ms, cat, 'mese', '2026-12-10', '2026-12-10'); assert.equal(r.ora, 3000); assert.equal(r.prima, 1000);
  assert.equal(confronta(ms, cat, 'mese', '2026-12-10', '2027-01-10').prima, 10000);
  assert.equal(confronta([m('2026-02-28', 5), m('2026-03-30', 5)], cat, 'mese', '2026-03-30', '2026-03-30').prima, 500);
});
test('gli anni si confrontano solo sui mesi segnati in entrambi', () => {
  const r = confronta([m('2025-01-05', 10), m('2026-01-05', 15), m('2026-02-05', 100)], cat, 'anno', '2026-06-01', '2026-02-28');
  assert.equal(r.ora, 1500); assert.equal(r.prima, 1000); assert.equal(r.speso, 11500); assert.deepEqual(r.esclusi, [{ mese: '02', anno: '2025' }]);
});
test('promemoria per la spesa fissa mancante', () => {
  const ms = ['07', '08', '09', '10', '11'].map((x) => m(`2026-${x}-05`, 300, 'a', `Affitto ${x}`));
  assert.equal(mancanti(ms, cat, '2026-12', '2026-12-04').length, 0);
  assert.equal(mancanti(ms, cat, '2026-12', '2026-12-10')[0].nome, 'Affitto');
  assert.equal(daRicordare(ms, cat, '2027-01-02')[0].mese, '2026-12');
  assert.equal(mancanti([...ms, m('2026-12-01', 310, 'a')], cat, '2026-12', '2026-12-10').length, 0);
  assert.equal(mancanti(['07', '08', '09', '10', '11'].map((x, i) => m(`2026-${x}-05`, 10 + i * 40)), cat, '2026-12', '2026-12-31').length, 0);
});
test('risparmio: solo voci frequenti e non fisse', () => {
  const ms = []; for (let i = 1; i <= 12; i++) { const x = String(i).padStart(2, '0'); ms.push(m(`2026-${x}-05`, 300, 'a'), m(`2026-${x}-06`, 20), m(`2026-${x}-07`, 20)); }
  const r = riducibili(ms, cat, '2026-12-31'); assert.deepEqual(r.map((x) => [x.id, x.anno, x.volte, x.media]), [['r', 48000, 24, 2000]]);
  assert.equal(riducibili(ms.slice(0, 4), cat, '2026-12-31').length, 0);
});
