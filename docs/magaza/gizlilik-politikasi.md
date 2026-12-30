# Gizlilik politikası ve kullanım koşulları

Metinler tek yerde durur: `app/src/legal/gizlilik.json` ve `app/src/legal/kosullar.json`. Uygulama bunları Ayarlar'da gösterir, web sayfaları da aynı dosyalardan üretilir; ikisi birbirinden ayrı düşmez.

## Web sayfasını hazırlamak

1. `app/src/legal/yayinci.json` yayıncının adını, iletişim e-postasını ve tarihi tutar; 30 Aralık 2026'da dolduruldu. Üçü de herkese görünür, uygulamadaki metne ve "Sorun bildir" e-postasına da girer. Metin değişince tarihi, alan adı alınınca adresi güncelle.
2. `app` klasöründe `node scripts/make-legal-pages.js` → `docs/web/gizlilik.html` ve `docs/web/kosullar.html`.
3. İki sayfayı herkese açık bir adrese koy; adresi Play Console'a ve App Store Connect'e gir.

Posta adresi hiçbir metne yazılmaz. Telefonda e-posta uygulaması yoksa "Sorun bildir" paylaş menüsünü açar.

## Metin neye dayanıyor

- "Yazı okuma" bölümü Google'ın "ML Kit Android data disclosure" sayfasına dayanıyor (10 Aralık 2026'da okundu). Sayfa, fotoğrafın ya da okunan yazının toplandığını listelemiyor. Kitaplığın sürümü değişirse sayfayı yeniden oku.
- "Tarayıcı sürümü": paket-basi.expo.app açılınca bütün istekler kendi adresine gidiyor (30 Aralık 2026'da ölçüldü), okuma dosyaları `/ocr` klasöründen geliyor. Sayfa kapatılırsa bölüm de çıkarılır.
- "Hakların": bizde yalnız bize yazılan e-postalar var. Uygulama bize veri göndermeye başlarsa bölüm yeniden yazılır.
- "Telefonun kendi yedeği": Android'de cihaz yedeği, iPhone'da iCloud yedeği bilerek açık bırakıldı; telefon değiştiren kurye kayıtlarını geri alabilsin diye.
- Satış açılırsa iki metin de değişmeli: satın almayı mağaza yürütür, kart bilgisi yayıncıya gelmez; abonelik hizmetinin işlediği bilgiler yazılmalı. Koşullardaki "Ücret" bölümü de.
- Hesaplayıcı sayfasına form ya da sayaç eklenirse o sayfa için ayrı bir not gerekir.
- Metinler bir hukukçu tarafından gözden geçirilmedi.
