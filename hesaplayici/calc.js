// Esnaf kurye aylık net kazanç hesabı. Tutarlar TL, vergi hariç.
(function (root) {
  // "100.000" ve "1.500,50" Türkçe biçimi; "8.5" ve "8,5" ondalık sayılır.
  function sayi(v) {
    const s = String(v ?? '').trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function hesapla(g) {
    const gelir = sayi(g.brut) + sayi(g.bahsis);
    const degisken = sayi(g.yakit) + sayi(g.bakim) + sayi(g.telefon) + sayi(g.diger);
    const sabit =
      sayi(g.bagkur) + sayi(g.muhasebe) + sayi(g.sigorta) + sayi(g.odaAidatiYillik) / 12;
    const masraf = degisken + sabit;
    const net = gelir - masraf;
    const saat = sayi(g.gun) * sayi(g.gunlukSaat);
    const paket = sayi(g.paket);
    return {
      gelir,
      masraf,
      net,
      saat,
      saatlikNet: saat > 0 ? net / saat : null,
      paketBasiNet: paket > 0 ? net / paket : null,
      masrafOrani: gelir > 0 ? masraf / gelir : null,
    };
  }

  const api = { hesapla };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KuryeHesap = api;
})(this);
