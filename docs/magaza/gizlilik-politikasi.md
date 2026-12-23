# Gizlilik politikası ve kullanım koşulları

Metinler tek yerde durur: `app/src/legal/gizlilik.json` ve `app/src/legal/kosullar.json`. Uygulama bunları Ayarlar'da gösterir, web sayfaları da aynı dosyalardan üretilir; ikisi birbirinden ayrı düşmez.

## Web sayfasını hazırlamak

1. `app/src/legal/yayinci.json` dosyasına yayıncının adını, iletişim e-postasını ve tarihi yaz. Üçü de herkese görünür. Yazılınca uygulamadaki metne ve "Sorun bildir" e-postasına da girer.
2. `app` klasöründe `node scripts/make-legal-pages.js` → `docs/web/gizlilik.html` ve `docs/web/kosullar.html`.
3. İki sayfayı herkese açık bir adrese koy; adresi Play Console'a ve App Store Connect'e gir.

Yayıncı adı ve e-posta boşken uygulama bu iki cümleyi göstermez, "Sorun bildir" de e-posta yerine paylaş menüsünü açar. **Mağazaya göndermeden önce doldurulmaları gerekir.**

## Metin neye dayanıyor

- "Yazı okuma" bölümü Google'ın "ML Kit Android data disclosure" sayfasına dayanıyor (10 Aralık 2026'da okundu). Sayfa, fotoğrafın ya da okunan yazının toplandığını listelemiyor. Kitaplığın sürümü değişirse sayfayı yeniden oku.
- "Telefonun kendi yedeği": Android'de cihaz yedeği, iPhone'da iCloud yedeği bilerek açık bırakıldı; telefon değiştiren kurye kayıtlarını geri alabilsin diye.
- Satış açılırsa iki metin de değişmeli: satın almayı mağaza yürütür, kart bilgisi yayıncıya gelmez; abonelik hizmetinin işlediği bilgiler yazılmalı. Koşullardaki "Ücret" bölümü de.
- Hesaplayıcı sayfasına form ya da sayaç eklenirse o sayfa için ayrı bir not gerekir.
- Metinler bir hukukçu tarafından gözden geçirilmedi.
