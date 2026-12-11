# Google Play mağaza sayfası taslağı

Bu dosya taslaktır. Metni Play Console'a girmek ve sayfayı yayınlamak sende.

Karakter sınırları ve görsel ölçüleri Google'ın "Best practice for your store listing" ve "Add preview assets to showcase your app" yardım sayfalarından alındı (10 Aralık 2026'da okundu).

## Uygulama adı (en çok 30 karakter)

```
Kurye Defteri: Net Kazanç
```

25 karakter. Google başlıkta "ücretsiz", "en iyi", "1 numara" gibi sözleri ve gereksiz büyük harfi kabul etmiyor; bu adda yok.

## Kısa açıklama (en çok 80 karakter)

```
Brüt değil, masraflardan sonra cebine kalan: günlük net ve saat başı kazanç.
```

76 karakter.

## Tam açıklama (en çok 4.000 karakter)

```
Platform uygulaması sana brüt kazancını gösterir. Kurye Defteri yakıt, bakım ve aylık sabit giderlerden sonra cebine kalanı ve saat başı net kazancını gösterir.

Yazmadan kayıt
Akşam, kazanç ekranının görüntüsünü ve gün içinde çektiğin yakıt ya da servis fişlerini seç. Uygulama yazıları telefonda okur ve her fotoğrafı bir kazanç ya da masraf kaydına çevirir. Sen rakamlara bakıp "hepsini kaydet"e basarsın. Banka uygulamasındaki hesap hareketlerinin görüntüsünden haftalık ödemeleri ve kartla aldığın yakıtı da çıkarır. İstersen her şeyi elle de girebilirsin.

Cebine kalan
• Günlük, haftalık, aylık ve yıllık net kazanç
• Saat başı ve paket başı net
• Kilometre başı maliyet (yakıt, bakım, lastik)
• Bağ-Kur, muhasebeci, sigorta gibi aylık giderleri bir kez girersin; uygulama günlere paylaştırır

Hangisi daha çok kazandırıyor
Platformları, haftanın günlerini, çalıştığın ilçeleri ve günün saatlerini saat başı net kazanca göre sıralar.

Vergi tahmini
Basit usul ya da gerçek usul seçimine göre 2026 gelir vergisi dilimleriyle bir tahmin gösterir. Bu yalnız bir tahmindir; kesin tutar için mali müşavirine danış.

Haftalık kart
Haftanı tek bir görsel olarak paylaş. "Tutarları gizle" seçeneğiyle yalnız gün, saat ve paket sayısı görünür.

Kayıtların sende
Hesap açmazsın. Kayıtların telefonunda durur. Yedek dosyasını nereye kaydedeceğini sen seçersin.

Kurye Defteri hiçbir teslimat platformuna bağlı değildir ve platform uygulamalarına erişmez; yalnız senin seçtiğin fotoğrafları okur.
```

İlk cümle, uygulamanın şimdiki yola (platformun brüt ekranına) ne eklediğini söyleyen cümledir; metni kısaltırsan o cümle kalsın.

Platformların marka adlarını bilerek yazmadım; başkasının markası mağaza sayfasında sorun çıkarabilir.

### Abonelik açıldığında eklenecek paragraf

Abonelik satışa çıkmadan bu paragrafı ekleme. Fiyatı metne yazma; fiyatı mağaza kendi gösterir.

```
Günlük kayıt ve son 30 günün özeti ücretsizdir. Tüm geçmiş, karşılaştırma, vergi tahmini ve yedeği dışa aktarma abonelikle açılır.
```

## Görseller

| Görsel | Ölçü | Durum |
| --- | --- | --- |
| Uygulama simgesi | 512 × 512, 32 bit PNG | Simge var (`app/assets/images/icon.png`); bu ölçüde dışa aktarılacak |
| Öne çıkan görsel | 1024 × 500, JPEG ya da saydamsız PNG | Yok, hazırlanacak |
| Telefon ekran görüntüleri | 2 ile 8 arası, 9:16 dikey | Yeniden çekilecek |

`docs/` içindeki ekran görüntüleri bu daldan önce çekildi. İlçe ve günün saati sıralamaları ile kilometre başı maliyet onlarda görünmüyor. Yenileri emülatörde, uydurma test verisiyle çekilmeli.

Önerilen sıra ve alt yazılar:

1. Bugün: "Bugün cebine kalan"
2. Fotoğraftan kayıt: "Ekran görüntüsünü seç, uygulama okusun"
3. Özet: "Hafta, ay, yıl: net ve saat başı net"
4. Karşılaştır: "Hangi platform, hangi gün, hangi ilçe?"
5. Banka hareketleri: "Haftalık ödemeler tek görüntüden"
6. Vergi tahmini: "2026 dilimleriyle tahmin"
7. Haftalık kart: "Haftanı paylaş, istersen tutarları gizle"

## Sende olan seçimler

- Kategori. Gelir ve gider takibi olduğu için Finans uygun görünüyor; seçim Play Console'da senin.
- İletişim e-postası. Mağaza sayfasında herkese görünür.
- Gizlilik politikasının herkese açık adresi (`gizlilik-politikasi.md`).
