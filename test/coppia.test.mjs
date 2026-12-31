import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
test('divisione: la somma delle parti e\' sempre la spesa', () => {
  for (const io of [1, 2]) for (const chi of [1, 2]) {
    const p = (m, x) => { const parte1 = L.dividi(1001, m, chi, io, x); assert.ok(parte1 >= 0 && parte1 <= 1001); return L.miaParte({ centesimi: 1001, parte1 }, io); };
    assert.equal(p('meta'), chi === io ? 501 : 500); assert.equal(p('altro'), chi === io ? 0 : 1001); assert.equal(p('parte', 300), 300);
    for (const m of ['meta', 'altro']) assert.equal(L.modoDi({ centesimi: 1001, pagata_da: chi, parte1: L.dividi(1001, m, chi, io) }, io), m);
  }
});
test('saldo opposto per le due persone, le saldate non contano', () => {
  const l = [{ centesimi: 62000, parte1: 31000, pagata_da: 2 }, { centesimi: 5000, parte1: 1000, pagata_da: 1 }, { centesimi: 900, parte1: 450, pagata_da: 2, saldata_il: '2027-01-01' }];
  assert.equal(L.saldo(l, 1), -27000); assert.equal(L.saldo(l, 2), 27000);
});
test('nel personale entra solo la propria parte', () => {
  const cat = [{ id: 'x', nome: 'Casa' }, { id: 'a', nome: 'Affitto' }];
  const q = L.quoteMie([{ id: 1, data: '2027-01-01', centesimi: 62000, parte1: 31000, pagata_da: 2, categoria: 'Affitto', nota: '' }, { id: 2, data: '2027-01-01', centesimi: 100, parte1: 0, pagata_da: 1, categoria: 'Boh', nota: '' }], 1, cat);
  assert.equal(q.length, 1); assert.equal(q[0].centesimi, 31000); assert.equal(q[0].categoria_id, 'a'); assert.equal(L.totale(q), 31000);
});
test('categorie rinominate: restano abbinate fra le due persone', () => {
  const mie = [{ id: 'm', nome: 'Mutuo', ordine: 150 }, { id: 'c', nome: 'Casa', ordine: 180 }, { id: 'z', nome: 'Gatto', ordine: 210 }];
  assert.equal(L.nomeComune(mie[0]), 'Affitto'); assert.equal(L.nomeComune(mie[2]), 'Gatto');
  assert.equal(L.trovaCategoria('Affitto', mie).id, 'm'); assert.equal(L.trovaCategoria('Sconosciuta', mie).id, 'c');
});
// Le regole di accesso (chi e' fuori non vede nulla, nella coppia non si vedono le spese personali) si provano sul database.
