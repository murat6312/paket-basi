# App Store sayfası taslağı

Bu dosya taslaktır. Metni App Store Connect'e girmek ve incelemeye göndermek sende. Alan sınırları Apple'ın App Store Connect yardım sayfalarındaki sınırlardır: ad 30, alt başlık 30, tanıtım metni 170, açıklama 4.000 karakter; anahtar sözcükler 100 bayt.

## Ad (en çok 30 karakter)

```
Paket Başı: Kurye Kazancı
```

## Alt başlık (en çok 30 karakter)

```
Motokurye gelir gider takibi
```

28 karakter. "Defteri" yerine "takibi": mağaza "gelir gider takibi" aramasını ilk sırada öneriyor, "gelir gider defteri" önerisi yok.

## Tanıtım metni (en çok 170 karakter, sürüm göndermeden değişir)

```
Kazanç ekranının görüntüsünü seç, gerisini defter yapsın: yakıt, Bağ-Kur ve öbür masraflar düşülür, cebine kalan ve saat başı net görünür.
```

## Anahtar sözcükler (en çok 100 bayt)

Ad ve alt başlıkta geçen sözcükler burada tekrarlanmadı; Apple onları zaten arıyor. Türkçe harfler iki bayt sayar. Sözcüklerin nasıl seçildiği `../ARAMA-KELIMELERI.md` içinde. "kazanç" ve "takip" bilerek var: adda "kazancı", alt başlıkta "takibi" yazıyor ve mağaza ekli hâli aynı saymıyor olabilir.

```
kazanç,günlük,hesaplama,defteri,takip,masraf,esnaf,yakıt,hakediş,aylık,fiş,vergi,net,hesap
```

## Açıklama

Play sayfasındaki tam açıklama aynen kullanılır (`play-sayfasi.md`).

## Kategori ve yaş

- Birinci kategori: **İş**. İkinci kategori boş bırakılabilir. Finans seçilmesin; Apple finans uygulamalarında finans kuruluşu olmayı soruyor.
- Yaş anketinde bütün sorulara "yok"; sonuç en düşük yaş grubu çıkar.

## Gizlilik etiketi

iPhone sürümünde yazıyı telefonun kendi Vision özelliği okur; Android'deki ML Kit burada yok. Kayıtlar ve fotoğraflar dışarı gönderilmez.

Tek istek, açılışta Expo'ya sorulan “yeni düzeltme var mı” sorusudur (EAS Update) ve içinde kuruluma özel rastgele bir numara vardır. Bu yüzden yanıt "veri toplanmıyor" değil: **Tanımlayıcılar › Cihaz kimliği**, amaç **Uygulamanın çalışması**, kimliğe **bağlı değil**, izleme için **kullanılmıyor**. Sorgu, uygulamayı kapatan son hatanın adını da taşıyabildiği için [Expo'nun mağaza kılavuzu](https://docs.expo.dev/distribution/app-stores/) **Tanılama › Çökme verisi** seçeneğini de işaretletiyor; amacı ve bağlantı yanıtı aynı. Doldurmadan önce Expo'nun “App store privacy declarations for Expo Update” belgesiyle karşılaştır.

## Destek ve gizlilik adresi

İkisi de zorunlu. `scripts/make-legal-pages.js` iki sayfayı hazırlar; herkese açık bir yere konunca adresleri buraya yaz.

## İnceleme notu

```
Paket Başı is a personal income and expense log for self-employed motorcycle couriers in Turkey. No account or login is needed.

- The app does not move money, take payments, give loans or investment advice. Tax figures are labelled as estimates.
- Platform names are only the user's own labels for their records. The app has no connection to those platforms and never asks for their credentials.
- To try the photo feature: open the photo tab button "Ekran görüntüsü veya fiş ekle", choose the attached sample screenshot, check the figures and tap "Hepsini kaydet".
- Text in photos is read on the device with Vision. Records and photos never leave the phone; the only request the app makes is a check for app updates (EAS Update).
```

Nota örnek görüntü olarak `app/test-fixtures/scans/magaza-kazanc.png` eklenebilir (uydurma rakamlar, marka adı yok).

## Görseller

`docs/magaza/gorseller/` içinde: `iphone-69-1…8.png` (1320 × 2868) ve `iphone-61-1…8.png` (1206 × 2622). Sırası Play'dekiyle aynı.

**Yüklemeden önce:** iPhone görsellerinin 1, 6 ve 8 numaralıları eski. 1 ve 6 (Bugün) ile 8'de (haftalık kart) "Paket başı net" yok, 8'de ayrıca eski ad (Kurye Defteri) yazıyor. Yeni bir iPhone turunda `docs/ekran/iphone/` altındaki `bugun.png`, `koyu.png` ve `paylas.png` yenilenecek, sonra `node scripts/make-store-images.js iphone-69-1 iphone-69-6 iphone-69-8 iphone-61-1 iphone-61-6 iphone-61-8`.
