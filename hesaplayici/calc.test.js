const test = require('node:test');
const assert = require('node:assert/strict');
const { hesapla } = require('./calc.js');

test('tipik ay: net, saatlik ve paket başı net', () => {
  const r = hesapla({
    brut: 100000, bahsis: 2000, gun: 26, gunlukSaat: 10, paket: 1300,
    yakit: 15000, bakim: 4000, telefon: 600, diger: 1400,
    bagkur: 9000, muhasebe: 1500, sigorta: 1000, odaAidatiYillik: 3600,
  });
  assert.equal(r.gelir, 102000);
  assert.equal(r.masraf, 32800); // 21000 değişken + 11500 sabit + 300 aidat
  assert.equal(r.net, 69200);
  assert.equal(r.saat, 260);
  assert.ok(Math.abs(r.saatlikNet - 266.15) < 0.01);
  assert.ok(Math.abs(r.paketBasiNet - 53.23) < 0.01);
});

test('sıfır saat ve sıfır paket: oranlar boş döner', () => {
  const r = hesapla({ brut: 5000, gun: 0, gunlukSaat: 8, paket: 0 });
  assert.equal(r.saatlikNet, null);
  assert.equal(r.paketBasiNet, null);
  assert.equal(r.net, 5000);
});

test('masrafsız ay: masraf oranı sıfır', () => {
  const r = hesapla({ brut: 40000, gun: 20, gunlukSaat: 8 });
  assert.equal(r.masrafOrani, 0);
  assert.equal(r.saatlikNet, 250);
});

test('boş, negatif ve metin girdiler sıfır sayılır', () => {
  const r = hesapla({ brut: '', bahsis: -500, yakit: 'abc', gun: '10', gunlukSaat: '5' });
  assert.equal(r.gelir, 0);
  assert.equal(r.masraf, 0);
  assert.equal(r.saat, 50);
  assert.equal(r.masrafOrani, null);
});

test('Türkçe sayı biçimleri doğru okunur', () => {
  const r = hesapla({ brut: '100.000', bahsis: '1.500,50', gun: '20', gunlukSaat: '8,5', paket: '1.000' });
  assert.equal(r.gelir, 101500.5);
  assert.equal(r.saat, 170);
  const r2 = hesapla({ brut: '1000', gun: '10', gunlukSaat: '8.5' });
  assert.equal(r2.saat, 85);
});

test('masraf gelirden büyükse net eksiye düşer', () => {
  const r = hesapla({ brut: 10000, yakit: 6000, bagkur: 9000, gun: 10, gunlukSaat: 5 });
  assert.equal(r.net, -5000);
  assert.equal(r.saatlikNet, -100);
});
