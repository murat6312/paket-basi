# Aboneliği açmak

Aboneliğin uygulama tarafı hazır, satış tarafı kapalı. Şu an hiçbir özellik kilitli değil ve uygulama hiçbir şey satmıyor.

## Şu an ne var

- `app/src/features/premium/plan.ts`: neyin ücretsiz, neyin abonelikle olduğu. `PAYWALL_ENABLED = false` olduğu sürece her şey herkese açık.
- `app/src/features/premium/store.ts`: mağazaya açılan tek kapı. `getStore()` şimdilik `null` döner; satın alma kütüphanesi kurulu değil.
- `app/src/app/abonelik.tsx`: ücretsiz ve abonelik farkını gösteren ekran. Mağaza bağlanınca fiyatı ve satın alma düğmelerini kendisi gösterir.
- Kilit açıldığında kapanacak yerler: 30 günden eski özetler, Karşılaştır sekmesi, vergi tahmini, yedeği dışa aktarma. Yedeği geri yükleme hiç kilitlenmez; kurye kendi kaydına her zaman ulaşır.

Ayrım yapım dokümanındaki gelir modeli tablosundan alındı. Değiştirmek için `plan.ts` içindeki `PAID_FEATURES` ve `PLAN_ROWS` yeter.

## Sende olan kararlar

1. Fiyat. Yapım dokümanındaki rakamlar tahmindi. Kodda fiyat yok; fiyatı mağaza kendi gösterir.
2. Deneme süresi olacak mı, kaç gün.
3. Hangi özelliklerin abonelikle geleceği (yukarıdaki ayrım yalnız başlangıç).

Google'ın hizmet bedeli: "Service fees" yardım sayfasına göre (10 Aralık 2026'da okundu) Avustralya, AEA, Japonya, Birleşik Krallık ve ABD dışındaki ülkelerde otomatik yenilenen aboneliklerde %15. Sayfa, yeni oranların öteki ülkelere de geleceğini söylüyor ama tarih vermiyor; ürünü açmadan önce sayfaya yeniden bak.

## Sırayla yapılacaklar

1. Google Play geliştirici hesabı (`docs/yayin-kontrol-listesi.md`).
2. Play Console'da abonelik ürünü: aylık ve yıllık plan, istersen deneme. Fiyatı burada girersin.
3. Abonelik hizmeti hesabı. Yapım dokümanı RevenueCat'i öneriyor. Hesabı açmak, şartlarını kabul etmek ve Play'e bağlamak sende.
4. Paketleri kurmak. RevenueCat'in Expo kurulum sayfasına göre (10 Aralık 2026'da okundu) Expo SDK 58'de komut şu:

   ```sh
   cd app
   npx expo install expo-dev-client react-native-purchases react-native-purchases-ui
   ```

   Gerçek satın alma yalnız geliştirme derlemesinde çalışır. Paketler kurulduktan sonra uygulama yeniden derlenmelidir.
5. `store.ts` içinde `getStore()` için bir uyarlayıcı yazmak. Dört işlev yeter:
   - `offers`: mağazadaki aylık ve yıllık paketler; fiyat metni ve deneme süresi kütüphanenin döndürdüğü ürün bilgisinden gelir.
   - `current`: abonelik etkin mi, deneme mi, ne zaman bitiyor.
   - `purchase`: mağazanın kendi satın alma ekranını açar.
   - `restore`: daha önce alınmış aboneliği geri getirir.

   Ekranlar yalnız bu dört işlevi çağırır; kütüphaneye başka hiçbir dosya dokunmaz. Hizmetin anahtarını depoya yazma; EAS ortam değişkeni kullan.
6. Play'in lisanslı test hesabıyla denemek: satın al, iptal et, uygulamayı silip yeniden kur, "Satın alımı geri yükle"ye bas.
7. `plan.ts` içinde `PAYWALL_ENABLED = true`.
8. Metinleri güncellemek: mağaza açıklamasına abonelik paragrafı (`docs/magaza/play-sayfasi.md`), gizlilik politikasına abonelik bölümü, veri güvenliği formuna satın alma verisi.

## Denenmesi gerekenler

Kilitlerin kendisi (`canUse`, `visibleRange`) birim testlerinde. Ekranların kilitli hali hiçbir cihazda denenmedi; `PAYWALL_ENABLED` açılmadan önce emülatörde şunlara bak:

- Özet'te 30 günden eski bir dönem seçilince kilit kartı çıkıyor mu.
- Ay ya da yıl seçiliyken yalnız son 30 günün gösterildiği notu görünüyor mu.
- Karşılaştır sekmesi kilit kartını gösteriyor mu.
- Ayarlar'da yedek alma düğmesi Abonelik ekranına götürüyor, geri yükleme çalışmaya devam ediyor mu.
