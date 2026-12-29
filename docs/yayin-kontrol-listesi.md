# Yayına kalanlar

Kodla, testle ya da taslak metinle kapatılabilen eksikler kapatıldı. Aşağıdakiler bir karar, bir hesap, para ya da gerçek bir cihaz istiyor.

Ücretler ve kurallar Google'ın ve Apple'ın kendi sayfalarından, 10 Aralık 2026'da okundu.

## Senin kararın ya da hesabın gerekenler

| İş | Senden gereken |
| --- | --- |
| Google Play geliştirici hesabı | Hesabı açmak; bir kerelik 25 ABD doları kayıt ücreti. Kişisel hesapta Play Console uygulamasıyla bir Android cihazı doğrulamak |
| Kapalı test | 13 Kasım 2023'ten sonra açılmış kişisel hesaplarda zorunlu: en az 12 test kullanıcısı, kesintisiz 14 gün, ardından üretim erişimi başvurusu. Hesabın daha eskiyse bu şart yok |
| Gizlilik politikası | Adın, iletişim e-postan ve metnin duracağı herkese açık bir adres (`docs/magaza/gizlilik-politikasi.md`) |
| Veri güvenliği formu ve öteki beyanlar | Play Console'da doldurup göndermek (`docs/magaza/veri-guvenligi-formu.md`) |
| Mağaza sayfası | Metni onaylamak, kategori ve iletişim e-postası seçmek (`docs/magaza/play-sayfasi.md`) |
| Abonelik | Fiyat ve deneme kararı, Play'de abonelik ürünü, abonelik hizmeti hesabı (`docs/abonelik.md`) |
| iPhone | Apple Developer Program üyeliği: yılda 99 ABD doları. Uygulama bilgisayardaki sanal iPhone'da baştan sona denendi (23 Aralık 2026), gerçek iPhone'da henüz çalıştırılmadı |
| Gerçek ekran görüntüleri | Yemeksepeti kurye uygulamasınınkiler geldi ve okunuyor (23 Aralık 2026). Trendyol Go, Getir ve Migros Hemen kuryelerinden kazanç ekranı görüntüleri; yapım dokümanındaki 5 kurye görüşmesi |
| Paket adı | `com.mehmetmetintekin.paketbasi` (29 Aralık 2026'da adla birlikte değişti). Mağazaya ilk yükleme yapıldıktan sonra değiştirilemez |
| Vergi tahmini | Hesabı bir mali müşavire göstermek |
| Hesaplayıcı sayfası | "Haber ver" formunun adresi, sayaç hesabı ve sayfanın yayınlanacağı yer |
| Kâr haritası | Sunucu ve açık rıza gerektiriyor. Yapım dokümanındaki eşik (tek şehirde haftada en az 5 gün kayıt giren 300 kurye) dolmadan başlamıyor. Telefondaki karşılığı bu dalda var: Karşılaştır sekmesi kendi ilçelerini ve saatlerini sıralıyor |

## Acil düzeltme yolu

Uygulamada EAS Update var: yalnız ekran ve hesap kodunu değiştiren bir düzeltme, mağaza incelemesini beklemeden kurulu uygulamalara gider. Yalnız acil hatada kullanılır; yeni özellik mağazadan çıkar.

1. Düzeltmeyi yayındaki sürümün kodundan yap, testleri çalıştır.
2. Önce küçük bir gruba: `npx eas-cli@latest update --channel production --environment production --rollout-percentage 10 --message "..."`
3. Sorun yoksa oranı 100'e çıkar: `npx eas-cli@latest update:edit`
4. Yeni bir kütüphane ya da `app.json` değişikliği varsa bu yol olmaz; `version` artırılıp mağazaya yeni sürüm gönderilir.

Bu yol henüz denenmedi.

## Telefonun kendi yedeği

Android'in ve iCloud'un yedeği açık bırakıldı: telefon değiştiren kurye kayıtlarını geri alabilir. Gizlilik metni bunu söylüyor.

## Gerçek telefon gerekenler

Android emülatöründe bütün ekranlar denendi. Kalanlar:

- Bir kuryenin kendi Android telefonunda birkaç gün kullanması: kendi ekran görüntüleri, akşam hatırlatması, telefonun pil tasarrufu.
- Gerçek iPhone'da ilk çalıştırma: kamera ve kuryenin kendi fotoğrafları. Sanal iPhone'da örnek görüntüler doğru okundu; onun kamerası yok.
