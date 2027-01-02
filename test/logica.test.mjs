import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';

test('tastierino', () => {
  const scrivi = (s) => [...s].reduce(L.premi, '0');
  assert.equal(scrivi('12,50'), '12,50');
  assert.equal(scrivi('007'), '7');
  assert.equal(scrivi('1,234'), '1,23');
  assert.equal(scrivi('1,,5'), '1,5');
  assert.equal(L.premi('7', '⌫'), '0');
  assert.equal(L.inCentesimi('12,5'), 1250);
  assert.equal(L.inCentesimi('12,'), 1200);
  assert.equal(L.inCentesimi('0,07'), 7);
  assert.equal(L.daCentesimi(1205), '12,05');
  assert.equal(L.daCentesimi(1200), '12');
});

test('date e importi', () => {
  assert.equal(L.oggi(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  assert.equal(L.spostaMese('2027-01', -1), '2026-12');
  assert.equal(L.spostaMese('2026-12', 1), '2027-01');
  assert.equal(L.nomeGiorno('2026-12-31', '2027-01-01'), 'Ieri');
  assert.equal(L.nomeGiorno('2026-12-30', '2027-01-01'), 'Mercoledì 30 dicembre 2026');
  assert.equal(L.euro(123450).replace('\u00a0', ' '), '1.234,50 €');
});

test('le spese da rimborsare e le entrate non entrano nel totale', () => {
  assert.equal(L.totale([{ tipo: 'spesa', centesimi: 100 }, { tipo: 'spesa', centesimi: 50, da_rimborsare: true }, { tipo: 'entrata', centesimi: 900 }]), 100);
});

test('riquadri: coprono tutta l\'area senza uscire', () => {
  const v = [80000, 42000, 40000, 20000, 1000].map((centesimi, i) => ({ id: i, centesimi }));
  const r = L.riquadri(v, 358, 280);
  assert.equal(r.length, 5);
  assert.ok(Math.abs(r.reduce((s, q) => s + q.w * q.h, 0) - 358 * 280) < 1);
  for (const q of r) assert.ok(q.w > 60 && q.h > 40, JSON.stringify(q));
});

test('import Monefy: virgolette, entrate, doppioni', () => {
  const csv = 'date,account,category,amount,currency,converted amount,currency,description\n10/11/2025,Cash,Entertainment,-7,EUR,-7,EUR,Caffe al bar\n10/11/2025,Cash,Entertainment,-7,EUR,-7,EUR,Caffe al bar\n02/03/2024,Cash,Salary,250,EUR,250,EUR,"Prova, ""x"" "\n';
  const r = L.daMonefy(csv);
  assert.equal(r.length, 3);
  assert.notEqual(r[0].chiave_import, r[1].chiave_import);
  assert.deepEqual(L.daMonefy(csv).map((x) => x.chiave_import), r.map((x) => x.chiave_import));
  assert.equal(r[2].tipo, 'entrata');
  assert.equal(r[2].nota, 'Prova, "x"');
  assert.equal(r[0].categoria, 'Bar e caffè');
  assert.throws(() => L.daMonefy('a,b\n1,2'));
});

test('file gia\' riordinato: la categoria resta quella scritta', () => {
  const r = L.daMonefy('date,account,categoria,amount,currency,converted amount,currency,description\n01/03/2025,,Lavoro,-150,EUR,-150,EUR,Affitto locale\n');
  assert.equal(r[0].categoria, 'Lavoro');
});

test('pagamenti: la categoria proposta viene dalle spese simili', () => {
  const cat = [{ id: 'a' }, { id: 'b' }, { id: 'c', archiviata: true }];
  const ms = [['Spesa Conad', 'a'], ['conad', 'a'], ['Conad fiori', 'b'], ['Bar Italia', 'b']].map(([nota, categoria_id], i) => ({ id: i, tipo: 'spesa', nota, categoria_id }));
  assert.equal(L.suggerisci({ id: 9, nota: 'Conad City', negozio: 'CONAD CITY 12' }, ms, cat), 'a');
  assert.equal(L.suggerisci({ id: 9, nota: 'Apple Italia', negozio: 'APPLE ITALIA' }, ms, cat), null);
  assert.equal(L.suggerisci({ id: 9, nota: '' }, ms, cat), null);
});

test('periodi del calendario', () => {
  const p = (t, r, a) => { const x = L.periodo(t, r, a); return [x.da, x.a]; };
  assert.deepEqual(p('mese', '2028-02-10'), ['2028-02-01', '2028-02-29']);
  assert.deepEqual(p('trimestre', '2026-12-31'), ['2026-10-01', '2026-12-31']);
  assert.deepEqual(p('semestre', '2026-06-30'), ['2026-01-01', '2026-06-30']);
  assert.deepEqual(p('anno', '2026-06-30'), ['2026-01-01', '2026-12-31']);
  assert.deepEqual(p('libero', '2026-06-30', '2026-06-01'), ['2026-06-01', '2026-06-30']);
  assert.equal(L.spostaPeriodo(L.periodo('trimestre', '2026-01-15'), -1).da, '2025-10-01');
  assert.equal(L.spostaPeriodo(L.periodo('giorno', '2027-01-01'), -1).a, '2026-12-31');
  assert.equal(L.spostaPeriodo(L.periodo('anno', '2026-05-01'), 1).a, '2027-12-31');
  const n = (t, r, a) => L.nomePeriodo(L.periodo(t, r, a), '2026-12-31');
  assert.equal(n('trimestre', '2025-11-01'), 'Ott - dic 2025'); assert.equal(n('giorno', '2026-12-30'), 'Ieri'); assert.equal(n('giorno', '2026-12-05'), '5 dic');
  assert.equal(n('libero', '2025-12-20', '2026-01-06'), '20 dic 2025 - 6 gen'); assert.equal(n('mese', '2026-12-01'), 'Dicembre');
  assert.equal(L.nel([{ data: '2026-12-01' }, { data: '2026-11-30' }], L.periodo('mese', '2026-12-31')).length, 1);
});

test('suggerimenti mentre si scrive', () => {
  const m = (nota, data, categoria_id = 'b', centesimi = 120, x = {}) => ({ nota, data, categoria_id, centesimi, tipo: 'spesa', ...x });
  const ms = [m('Caffe', '2026-01-01'), m('Caffè ', '2026-03-01', 'b', 130), m('Caffe', '2026-02-01'), m('Caffè sospeso', '2026-04-01'), m('Pausa caffè', '2026-04-01'), m('Decaffeinato', '2026-04-01'), m('Cafoni', '2026-04-01', 'b', 1, { comune: 'x' }), m('Caffettiera', '2026-04-01', 'casa')];
  const r = L.completa('CAF', ms, 'spesa');
  assert.deepEqual(r.map((x) => x.nota), ['Caffè', 'Caffè sospeso', 'Caffettiera', 'Pausa caffè']); assert.equal(r[0].centesimi, 130); assert.equal(r[0].volte, 3);
  assert.equal(L.completa('caf', ms, 'spesa', 'casa')[0].nota, 'Caffettiera');
  assert.equal(L.completa('c', ms, 'spesa').length, 0); assert.equal(L.completa('caf', ms, 'entrata').length, 0); assert.equal(L.completa('(', ms, 'spesa').length, 0);
});
