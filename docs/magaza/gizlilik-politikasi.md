# Gizlilik politikası taslağı

Bu dosya taslaktır. Köşeli parantez içindeki yerleri doldurmak, metni herkese açık bir adrese koymak ve o adresi Play Console'a girmek sende. Google, hiç veri toplamayan uygulamalardan da gizlilik politikası adresi istiyor.

Metin, uygulamanın bu daldaki haline göre yazıldı. Aşağıdaki "Yayından önce" listesindeki bir şey değişirse metni de güncelle.

---

## Kurye Defteri Gizlilik Politikası

Son güncelleme: [TARİH]

Kurye Defteri'ni [AD SOYAD] geliştirir. Sorular için: [E-POSTA]

### Kısaca

Kurye Defteri'nde hesap açmazsın. Girdiğin kazanç ve masraf kayıtları telefonunda durur. Uygulamanın kendi sunucusu yoktur; geliştirici kayıtlarını göremez.

### Telefonunda duran bilgiler

- Kazanç kayıtların: tarih, platform, kazanç, bahşiş, çalışılan süre, paket sayısı ve istersen kilometre, ilçe, başlangıç saati ve not.
- Masraf kayıtların ve aylık sabit giderlerin.
- Ayarların: vergi yöntemi, hatırlatma saati gibi.

Bu bilgiler yalnız uygulamanın telefondaki veritabanında tutulur.

### Fotoğraflar

Kazanç ekranının görüntüsünü ya da bir fişin fotoğrafını sen seçersin. Uygulama galerine toplu erişim izni istemez; yalnız seçtiğin fotoğrafları görür. Fotoğraftaki yazı telefonda okunur. Uygulama fotoğrafı ve okunan yazıyı hiçbir sunucuya göndermez; fotoğrafın kopyasını saklamaz, yalnız senin onayladığın rakamları kaydeder.

Kamera yalnız fiş fotoğrafı çekmek istediğinde açılır.

### Yazı okuma kütüphanesi (Android)

Android'de yazıyı okumak için Google'ın ML Kit kütüphanesi kullanılır. Okuma modeli uygulamanın içindedir ve internet olmadan çalışır. Google'ın açıklamasına göre bu kütüphane, kendi çalışmasını ölçmek için Google'a tanılama ve kullanım bilgisi gönderir: cihazın üreticisi, modeli ve işletim sistemi sürümü, uygulamanın paket adı ve sürümü, kuruluma özel bir kimlik, hız ölçümleri, işlenen girdinin ve çıktının boyutu, hata kodları. Bu bilgiler şifreli bağlantıyla gönderilir. Google bu kimliğin bir kişiyi ya da cihazı tanımak için tasarlanmadığını belirtir.

iPhone'da yazı, Apple'ın telefondaki Vision özelliğiyle okunur.

### Hatırlatma

Günlük hatırlatma telefonun kendi bildirimidir. Bildirim için bir sunucu kullanılmaz.

### Yedek ve paylaşım

Yedek aldığında uygulama kayıtlarını tek bir dosyaya yazar ve telefonun paylaşım ekranını açar. Dosyanın nereye gideceğini sen seçersin.

İstersen yedeğe parola koyarsın. O zaman dosya telefonda şifrelenir ve parolayı bilmeyen açamaz. Parola hiçbir yere kaydedilmez ve gönderilmez; unutursan geliştirici de dosyayı açamaz. Parola koymazsan dosya kazanç ve masraf kayıtlarını açık halde içerir, o yüzden güvendiğin bir yere kaydet.

Haftalık kartı paylaştığında da nereye gideceğini sen seçersin. "Tutarları gizle" seçeneği kartta para tutarlarını göstermez.

### Puan verme

Uygulama bir kez, mağazanın kendi puan verme penceresini açabilir. Bu pencereyi Google Play ya da App Store gösterir. Uygulama puan verip vermediğini öğrenmez.

### Telefonun kendi yedeği (Android)

Telefonunda Google yedeklemesi açıksa Android, uygulamanın verilerini senin Google hesabındaki özel bir alana yedekleyebilir ve yeni telefona kurulumda geri getirebilir. Bu yedeği Android yönetir; geliştirici ona erişemez. Telefonunun ayarlarından yedeklemeyi kapatabilirsin.

### Kayıtlarını silmek

Tek tek kayıtları uygulamadan silebilirsin. Hepsini silmek için telefonunun uygulama ayarlarından Kurye Defteri'nin verilerini temizle ya da uygulamayı kaldır. Telefonunun yedeklemesi açıksa orada bir kopya kalmış olabilir.

### Çocuklar

Kurye Defteri çalışan kuryeler içindir; çocuklara yönelik değildir.

### Değişiklikler

Bu politika değişirse yeni hali aynı adreste yayınlanır ve "Son güncelleme" tarihi değişir.

---

## Yayından önce

- [AD SOYAD], [E-POSTA] ve [TARİH] doldurulacak. Buraya yazdığın ad ve e-posta herkese görünür.
- Metnin konacağı herkese açık bir adres gerekli.
- Abonelik açılırsa bir bölüm eklenmeli: satın almayı Google Play yürütür, kart bilgisi geliştiriciye gelmez; abonelik durumunu izleyen bir hizmet kullanılırsa onun işlediği bilgiler (anonim kullanıcı kimliği, satın alma kayıtları) yazılmalı.
- `app.json` içinde `android.allowBackup` kapatılırsa "Telefonun kendi yedeği" bölümü çıkarılmalı. Şu an ayar yok; Expo'nun belgesine göre varsayılan açık.
- "Yazı okuma kütüphanesi" bölümü Google'ın "ML Kit Android data disclosure" sayfasına dayanıyor (10 Aralık 2026'da okundu). Sayfa, fotoğrafın ya da okunan yazının toplandığını listelemiyor. Kütüphane sürümü değişirse sayfayı yeniden oku.
- Hesaplayıcı sayfasına "haber ver" formu ve sayaç eklenirse o sayfa e-posta ve ziyaret bilgisi toplar; onun için ayrı bir not gerekir.
- Metni bir hukukçuya göstermek istersen bu senin kararın; ben hukuki değerlendirme yapmadım.
