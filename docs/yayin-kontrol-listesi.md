# Yayına kalanlar

Kodla, testle ya da taslak metinle kapatılabilen eksikler bu dalda kapatıldı. Aşağıdakiler bir karar, bir hesap, para ya da gerçek bir cihaz istiyor.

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
| iPhone | Apple Developer Program üyeliği: yılda 99 ABD doları. Uygulama bir iPhone'da hiç çalıştırılmadı |
| Gerçek ekran görüntüleri | Kuryelerden gerçek kazanç ekranı görüntüleri; yapım dokümanındaki 5 kurye görüşmesi |
| Vergi tahmini | Hesabı bir mali müşavire göstermek |
| Hesaplayıcı sayfası | "Haber ver" formunun adresi, sayaç hesabı ve sayfanın yayınlanacağı yer |
| Kâr haritası | Sunucu ve açık rıza gerektiriyor. Yapım dokümanındaki eşik (tek şehirde haftada en az 5 gün kayıt giren 300 kurye) dolmadan başlamıyor. Telefondaki karşılığı bu dalda var: Karşılaştır sekmesi kendi ilçelerini ve saatlerini sıralıyor |

## Açık iki teknik seçim

- Yedek dosyasının şifrelenmesi. Yapım dokümanı "şifreli tek dosya" diyor; yedek şu an düz metin. Şifreleme yeni bir paket ve bir karar istiyor: parola unutulursa yedek açılamaz.
- Android'in cihaz yedeği. `app.json` içinde `android.allowBackup` ayarı yok; Expo'nun belgesine göre varsayılan açık. Açık kalırsa telefon değiştiren kurye kayıtlarını geri alabilir; kapatılırsa kayıtlar telefondan hiç çıkmaz. Dokunmadım.

## Emülatör ya da telefon gerekenler

Bu ortamda emülatör yok. Aşağıdakiler bilgisayarındaki emülatörde yapılmalı:

- Yeni ekranları denemek: kayıt formunda ilçe ve başlangıç saati, fotoğraf kartlarında ilçe, Karşılaştır'da ilçe ve günün saati sıralamaları, Özet'te kilometre başı maliyet, Abonelik ekranı, Ayarlar'daki gizlilik notu.
- Eski sürümden güncelleme: önce ana daldaki sürümle birkaç kayıt gir, sonra bu dalı kur; kayıtlar duruyor mu bak. Şema değişikliği yalnız Node'un kendi SQLite'ında test edildi.
- Mağaza için yeni ekran görüntüleri ve öne çıkan görsel.
