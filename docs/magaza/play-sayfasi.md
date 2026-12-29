# Google Play mağaza sayfası taslağı

Bu dosya taslaktır. Metni Play Console'a girmek ve sayfayı yayınlamak sende.

Karakter sınırları ve görsel ölçüleri Google'ın "Best practice for your store listing" ve "Add preview assets to showcase your app" yardım sayfalarından alındı (10 Aralık 2026'da okundu).

## Uygulama adı (en çok 30 karakter)

```
Paket Başı: Kurye Kazancı
```

25 karakter. Ad 29 Aralık 2026'da seçildi; Play, App Store ve TÜRKPATENT aramasının sonucu `docs/rakipler.md` içinde. Google başlıkta "ücretsiz", "en iyi", "1 numara" gibi sözleri ve gereksiz büyük harfi kabul etmiyor; bu adda yok.

**Cümle içinde yalnız "Paket Başı" yazma.** "Paket Başı yakıt" her paketin yakıtı diye okunuyor. "Paket Başı uygulaması" ya da "bu defter" denir.

## Kısa açıklama (en çok 80 karakter)

```
Kurye kazanç ve gelir gider takibi: yakıt ve masraf düşünce cebine kalan net.
```

77 karakter. Bu metindeki arama sözleri `../ARAMA-KELIMELERI.md` ile seçildi; değiştirmeden önce oraya bak.

## Tam açıklama (en çok 4.000 karakter)

```
Platform uygulaması sana brüt kazancını gösterir. Bu defter yakıtı, bakımı ve aylık ödemelerini düşer, cebine kalanı söyler: günlük, saat başı ve paket başı.

Esnaf kurye için yapılmış bir gelir gider takibi. Motosikletinle, kendi faturanla çalışıyorsan günün sonunda gerçekten ne kazandığını burada görürsün.

Yazmadan kayıt
Akşam, kazanç ekranının görüntüsünü ve gün içinde çektiğin yakıt ya da servis fişlerini seç; istersen galeride Paylaş'a basıp Paket Başı'nı seç. Uygulama yazıları telefonda okur ve her fotoğrafı bir kazanç ya da masraf kaydına çevirir. Ödemeler listesinin görüntüsünden bir haftanın bütün günleri, vardiya geçmişinden çalıştığın saatler tek seferde gelir. Banka uygulamasındaki hesap hareketlerinden haftalık hakediş ödemelerini ve kartla aldığın yakıtı da çıkarır. Sen rakamlara bakıp kaydedersin. İstersen her şeyi elle de girebilirsin.

Kazanç ve masraf takibi
• Günlük kazanç ve haftalık, aylık, yıllık net
• Saat başı ve paket başı net
• Kilometre başı motosiklet maliyeti (yakıt, bakım, lastik)
• Bağ-Kur, muhasebeci, sigorta, motor taksiti gibi aylık ödemeleri bir kez girersin; uygulama günlere paylaştırır

Hangisi daha çok kazandırıyor
Platformları, haftanın günlerini, çalıştığın ilçeleri ve günün saatlerini saat başı net kazanca göre sıralar.

Vergi ve KDV tahmini
Basit usul ya da gerçek usul seçimine göre güncel gelir vergisi dilimleriyle bir tahmin gösterir. Hakedişin KDV dahil yatıyorsa KDV'yi kazancından ayırır. Bunlar yalnız tahmindir; kesin tutar için mali müşavirine danış.

Haftalık kart
Haftanı tek bir görsel olarak paylaş. "Tutarları gizle" seçeneğiyle yalnız gün, saat ve paket sayısı görünür.

Kayıtların sende
Hesap açmazsın, reklam yoktur. Kayıtların telefonunda durur, biz göremeyiz. Yedek dosyasını nereye kaydedeceğini sen seçersin; istersen parola koyarsın.

Paket Başı uygulaması hiçbir kurye ya da sipariş platformuna bağlı değildir ve platform uygulamalarına erişmez; yalnız senin seçtiğin fotoğrafları okur. Para taşımaz, kredi vermez, yatırım önermez. Kendi tuttuğun bir kurye kazanç ve masraf defteridir.
```

İlk cümle, uygulamanın şimdiki yola (platformun brüt ekranına) ne eklediğini söyleyen cümledir; metni kısaltırsan o cümle kalsın.

Platformların marka adları bilerek yazılmadı; başkasının markası mağaza sayfasında sorun çıkarabilir. Yıl da yazılmadı: vergi dilimleri her yıl değişir, metin eskimesin.

### Abonelik açıldığında eklenecek paragraf

Abonelik satışa çıkmadan bu paragrafı ekleme. Fiyatı metne yazma; fiyatı mağaza kendi gösterir.

```
Günlük kayıt ve son 30 günün özeti ücretsizdir. Tüm geçmiş, karşılaştırma, vergi tahmini ve yedeği dışa aktarma abonelikle açılır.
```

## Görseller

Hepsi hazır, `docs/magaza/gorseller/` içinde. Play Console'a bu sırayla yükle.

| Dosya | Ölçü | Üstündeki yazı |
| --- | --- | --- |
| `simge.png` | 512 × 512 | (uygulama simgesi) |
| `one-cikan.png` | 1024 × 500 | Paket Başı. Brüt değil, masraflardan sonra cebine kalan. |
| `telefon-1.png` | 1080 × 1920 | Bugün cebine kalan |
| `telefon-2.png` | 1080 × 1920 | Yazma, görüntüyü seç |
| `telefon-3.png` | 1080 × 1920 | Hafta, ay, yıl |
| `telefon-4.png` | 1080 × 1920 | Hangi gün, hangi ilçe? |
| `telefon-5.png` | 1080 × 1920 | Para nereye gitti? |
| `telefon-6.png` | 1080 × 1920 | Gece de göz yormaz |
| `telefon-7.png` | 1080 × 1920 | Vergi tahmini |
| `telefon-8.png` | 1080 × 1920 | Haftanı paylaş |

Görsellerdeki kazançlar, ilçeler ve platform adları uydurma; marka adı geçmiyor.

### Yeniden çekmek için

1. `node scripts/demo-backup.js demo.json <dün>` ile örnek yedeği hazırla, emülatörde Ayarlar › Yedek'ten geri yükle.
2. `app/test-fixtures/scans/magaza-*.png` görüntülerini galeriden seç, "Hepsini kaydet"e bas (bu görüntülerin tarihi 23 Aralık 2026; başka gün çekersen `.html` dosyalarındaki tarihi değiştir).
3. Ekranları 1080 × 2400 çek, `docs/ekran/` içine aynı adlarla koy. iPhone ekranları (1206 × 2622) iPhone turundan gelir ve `docs/ekran/iphone/` içine aynı adlarla konur.
4. `node scripts/make-store-images.js`

## Sende olan seçimler

- Kategori: **İş**. Finans seçilmesin: finans kuruluşu sorularını ve hesap türü şartlarını çeker. Finansal özellikler beyanında uygulamanın para taşımadığını, kredi vermediğini, yatırım önermediğini belirt.
- İletişim e-postası. Mağaza sayfasında herkese görünür.
- Gizlilik politikasının ve kullanım koşullarının herkese açık adresi (`gizlilik-politikasi.md`).
