# Play "Veri güvenliği" formu için hazırlık

Bu dosya taslak yanıtlardır. Formu Play Console'da doldurmak ve göndermek sende; beyan senin adına yapılır.

Tanımlar Google'ın "Provide information for Google Play's Data safety section" yardım sayfasından (10 Aralık 2026'da okundu):

- "Toplama", verinin uygulamadan telefonun dışına gönderilmesidir. Yalnız telefonda işlenen ve dışarı çıkmayan veri beyan edilmez.
- Uygulamadaki kütüphanelerin dışarı gönderdiği veri de beyan edilir.
- Hiç veri toplamayan uygulama da formu doldurur ve gizlilik politikası adresi verir.

## Uygulama ne gönderiyor

| Veri | Telefondan çıkıyor mu | Neden |
| --- | --- | --- |
| Kazanç, masraf, sabit gider kayıtları | Hayır | Telefondaki veritabanında durur |
| İlçe, başlangıç saati, not | Hayır | Elle yazılan metin; konum izni yok |
| Seçilen fotoğraflar ve okunan yazı | Hayır | Yazı telefonda okunur; uygulama bunları hiçbir yere göndermez |
| Yedek dosyası (istenirse parolalı), haftalık kart | Yalnız kullanıcı paylaşırsa | Telefonun paylaşım ekranı; hedefi kullanıcı seçer |
| ML Kit tanılama ve kullanım ölçümleri (Android) | Evet | Kütüphane Google'a gönderir |
| Düzeltme sorgusu (EAS Update) | Evet | Açılışta Expo'ya “yeni düzeltme var mı” diye sorar |

EAS Update satırı kütüphanenin kendi koduna (`node_modules/expo-updates`, istek başlıkları) ve Expo'nun [gizlilik açıklamasına](https://expo.dev/privacy-explained) dayanıyor: işletim sistemi, uygulama sürümü, proje numarası, kuruluma özel rastgele numara ve varsa uygulamayı kapatan son hatanın adı gider. Expo'nun mağaza beyanları için ayrı bir belgesi olduğu anlaşılıyor (“App store privacy declarations for Expo Update”); formu doldururken onu aç.

ML Kit satırı Google'ın "ML Kit Android data disclosure" sayfasına dayanıyor. Uygulamadaki sürüm `com.google.mlkit:text-recognition:16.0.1`, yani modeli uygulamanın içinde gelen sürüm. Sayfaya göre toplananlar: cihaz bilgisi (üretici, model, işletim sistemi sürümü), uygulama bilgisi (paket adı, sürüm), kuruluma özel kimlik, hız ölçümleri, ayarlar, girdi ve çıktının boyutu, olay türü, hata kodları. Amaç: tanılama ve kullanım analizi. Aktarım HTTPS ile şifreli. Sayfa bu verinin üçüncü taraflara aktarılmadığını söylüyor.

## Taslak yanıtlar

| Soru | Taslak yanıt |
| --- | --- |
| Uygulama gerekli veri türlerinden herhangi birini topluyor ya da paylaşıyor mu? | Evet (ML Kit ve EAS Update yüzünden) |
| Toplanan veri aktarım sırasında şifreleniyor mu? | Evet |
| Kullanıcı verisinin silinmesini isteyebiliyor mu? | Sende. Uygulamanın sunucusu yok; ML Kit ölçümleri ve EAS Update numarası için uygulamada bir silme yolu yok |
| Veri türü: Cihaz ya da diğer kimlikler | Toplanıyor (ML Kit'in ve EAS Update'in kuruluma özel kimlikleri) |
| Veri türü: Uygulama bilgisi ve performansı → Tanılama | Toplanıyor (hız ölçümleri, hata kodları) |
| Bu veriler için amaç | ML Kit: analiz. EAS Update: uygulamanın çalışması |
| Toplama isteğe bağlı mı? | Hayır, kapatılamıyor |
| Finansal bilgi, fotoğraflar, konum, kişisel bilgi | Toplanmıyor (telefondan çıkmıyor) |

## Emin olmadığım yerler

- "Paylaşım" sorusu. Google'ın ML Kit sayfası verinin üçüncü taraflara aktarılmadığını söylüyor ama bu formu nasıl dolduracağına geliştiricinin karar vereceğini de belirtiyor. Formdaki "paylaşım" tanımını Play Console'daki açıklamayla karşılaştır.
- Android'in cihaz yedeği. `allowBackup` açık olduğu için kayıtlar kullanıcının kendi Google hesabına yedeklenebilir. Bunun formda "toplama" sayılıp sayılmadığını doğrulayamadım.
- Abonelik açılırsa form değişir: satın alma geçmişi ve abonelik hizmetinin kimliği eklenir.

## Formun dışında Play Console'un isteyebileceği beyanlar

Bunları doğrulamadım; Play Console uygulama kurulumunda ne sorarsa o geçerli. Hepsi senin dolduracağın formlar: reklam içerip içermediği (içermiyor), uygulamaya erişim (giriş yok), içerik derecelendirme anketi, hedef kitle, finans özellikleri beyanı.
