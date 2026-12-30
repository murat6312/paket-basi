# Paket Başı

An earnings and expense log for self-employed motorcycle couriers in Turkey. Delivery platforms show couriers their gross pay. This app shows what is left after fuel, maintenance, social security, the accountant and other costs: net for the day, week, month and year, net per hour and net per package.

**The courier does not have to type.** They take a screenshot of the platform's earnings screen, or a photo of a fuel or service receipt. In the evening they pick these photos in the app, or send them to it from the gallery's share menu. The app reads the text **on the phone** and turns each photo into an income or expense entry. The courier checks the numbers and taps "save all".

**Development stopped on 30 December 2026; never released in a store.** The reasons are in [docs/rakipler.md](docs/rakipler.md) (Turkish). The browser version is still online.

## Status

| Part | Status |
| --- | --- |
| Android app (`app/`) | Built. A release build was tried end to end on the Android emulator (2026-12-24). Not yet used on a courier's own phone. |
| Reading the Yemeksepeti courier app | Works on ten photos of a real courier's phone: payments list, week total, shift history (2026-12-23). |
| Reading Trendyol Go, Getir and Migros Hemen courier apps | Built on made-up screens only; no real screenshot has been available yet. |
| iOS | Same code. Tried in a simulated iPhone 17 on GitHub's Macs, in Turkish, light and dark (2026-12-24). Not yet on a real iPhone. |
| Browser version | The same code as a web page, for trying the app on an iPhone before it is in the App Store: [paket-basi.expo.app](https://paket-basi.expo.app). Search engines are asked not to list it. See [Browser version](#browser-version). |
| Urgent fixes | `expo-updates` is built in: a JavaScript fix can reach installed copies without a new store version. Nothing has been sent this way yet. |
| Subscription | App side built with sales switched off: nothing is locked and nothing can be bought (`docs/abonelik.md`). |
| Earnings map (shared, across couriers) | Not started. It needs a server and consent; the Compare tab ranks the courier's own districts on the phone. |
| Store listing | Turkish text, privacy policy, data safety answers, icon, feature graphic and eight images per phone size in `docs/magaza/`. The search words behind the text are in `docs/ARAMA-KELIMELERI.md` (in Turkish). What is left before publishing is in `docs/yayin-kontrol-listesi.md`. |
| Demand-test calculator (`hesaplayici/`) | Built and tested; not deployed |

Application ID on both platforms: `com.mehmetmetintekin.paketbasi`.

The app was called "Kurye Defteri" until 29 December 2026. Other apps in the stores carry that name (`docs/rakipler.md`, in Turkish: rivals and the name search). Backups made under the old name still open.

## App

| Today | Photo entry | Summary | Compare |
| --- | --- | --- | --- |
| ![Today](docs/ekran/bugun.png) | ![Photo entry](docs/ekran/tara.png) | ![Summary](docs/ekran/ozet.png) | ![Compare](docs/ekran/karsilastir.png) |

| Where the money went | Tax estimate | Weekly card | First launch |
| --- | --- | --- | --- |
| ![Expense breakdown](docs/ekran/masraf.png) | ![Tax estimate](docs/ekran/vergi.png) | ![Weekly card](docs/ekran/paylas.png) | ![First launch](docs/ekran/tanitim.png) |

| Dark mode | Backup with a password | Settings |
| --- | --- | --- |
| ![Dark mode](docs/ekran/koyu.png) | ![Backup](docs/ekran/yedek.png) | ![Settings](docs/ekran/ayarlar.png) |

All figures, places and platform names in the screenshots are made up (`app/scripts/demo-backup.js` and `app/test-fixtures/scans/`), not from real couriers.

### First launch

Four short steps: what the app does, which platforms the courier works for, the monthly bills, and which screens to photograph, with an optional evening reminder. Every step can be skipped, and Settings can show it again.

### How photo entry works

```mermaid
flowchart LR
  A[Screenshot or receipt photo] --> B[Photo picker, multi-select<br/>no gallery permission]
  B --> C[TextReader native module<br/>ML Kit on Android, Vision on iOS]
  C --> D[Lines with positions]
  D --> D2[Tilt removed: photos of a screen are rarely straight]
  D2 --> E[scanPhoto: rows, keywords, amounts]
  E --> F{Kind}
  F -->|courier app: payments list| P[One income draft per day, checked against the week's total]
  F -->|courier app: shift history| Q[Hours and start time, added to that day's income]
  F -->|earnings screen| G[Income draft: platform, gross, tip, packages, hours, date]
  F -->|receipt| H[Expense draft: type, total, liters, date]
  F -->|unclear| I[Expense draft 'other' with the largest amount]
  G & H & I & P & Q --> J[Editable card; duplicates flagged]
  J --> K[(SQLite on the phone)]
```

- **Rows:** OCR lines on the same visual row are joined, so a label on the left and an amount on the right belong together. A value printed under its label is also found.
- **Amounts:** Turkish formats (`1.234,56`, `₺2.100`, `*399,97`, `1 234,50`). Dates and clock times are never read as money.
- **Earnings screens:** the platform is recognized by name. The total comes from labels such as "Toplam kazanç", "Kazanç" or "Hakediş". When the listed parts add up to the total, the tip is kept apart, so it is not counted twice. The same check catches a lira sign read as a digit ("₺80,00" as "680,00"). Packages and hours are also read ("9 sa 15 dk", "7:30", "8,5 saat").
- **Receipts:** the type comes from keywords (fuel brands and words such as "benzin" or "motorin" mean fuel; "servis" or "zincir" mean maintenance). The amount comes from the TOPLAM line, never TOPKDV. Liters are read for fuel.
- **Date:** read from the photo first, then from the screenshot's file name or EXIF, then today.
- Text recognition runs offline. The photo and the text read from it stay on the phone. The app makes one request of its own: at launch it asks Expo whether a fix has been published (`expo-updates`), and sends the system, the app version and a random per-installation number, no records. On Android, Google's ML Kit library sends Google diagnostics and usage metrics about itself (device model, app version, a per-installation ID, timings, error codes), according to Google's ML Kit data disclosure page; the Play data safety form has to declare that (`docs/magaza/veri-guvenligi-formu.md`).
- **Share menu:** a photo can be sent from the gallery with Share › Paket Başı, one or several at a time. A second share adds to the first.
- **Checks before saving:** duplicates, unusually large amounts and guessed dates are flagged and left out of "save all". Leaving the screen with unsaved cards asks first, and so do the forms with something typed in them.
- Reading platform apps directly (screen reading, accessibility access) is deliberately not used.

### Yemeksepeti courier app

`src/features/scan/rider.ts` reads three screens of the courier app. The photos can be picked together, in any order.

- **Payments list (Menü › Ödemeler):** each day with an amount becomes one income card with its package count. The hourly average is never taken as a day's income, and rows cut off at the edge are left out.
- **Week total:** when the days of that week are also there, the app compares them. If they add up, the total is not saved again. If only the package counts differ, a digit was probably misread and the card says so.
- **Shift history (Slotlar › Geçmiş):** the day's hours, first start time and district are added to that day's income, whether it is still a card or already in the ledger.
- **Other screens** (menu, open shifts) hold no earnings. The app says which screens to add instead.
- **Dates:** "10 Ara Per" is checked against the weekday. If the day number was misread but the weekday and its neighbours settle it, the app fills it in and asks the courier to check.

Photos taken at an angle work: the native module returns the tilt of every line, and `levelLines` turns the page straight before rows are joined.

### Bank and wallet statements

Platforms pay couriers weekly by bank transfer, and fuel is usually paid by card. So one screenshot of the bank app's transaction list can hold a whole week. `src/features/scan/statement.ts` turns each relevant row into its own card:

- **Income:** an incoming payment whose payer matches a platform becomes income, flagged as a bank payout. Payers often appear under their legal names, such as "YEMEK SEPETI ELEKTRONIK" or "GETIR PERAKENDE".
- **Expenses:** an outgoing card payment at a fuel station or a service becomes an expense.
- **Skipped rows:** groceries, transfers to people, cash withdrawals and monthly payments are skipped and counted. Monthly payments such as Bağ-Kur are already entered as fixed costs.
- **Food orders:** a payment to a platform, such as a food order, is never counted as income.
- **Balance:** the balance column is ignored.
- **Dates:**
  - Day headings ("9 Aralık 2026", "Bugün", "Dün") apply to the rows below them.
  - A date with a time under a row applies to that row.
  - In early January, "10 Ara" means the previous December.
- **Amounts:** bank apps centre the amount next to a two-line description, so ML Kit reads it as a separate row. `mergeAmountRows` joins it back using the line positions.
- **Double counting:** a weekly payout and the daily screenshots of the same platform describe the same work. When both exist within 9 days, in the ledger or among the cards picked together, the card warns and "save all" skips it. The same screenshot picked twice is flagged the same way.

A known gap: if the courier collected cash from customers, the platform deducts it from the payout. In that case the bank shows less than the courier earned, and the card says so.

### Real images

- **Yemeksepeti:** a courier photographed ten screens of the app on a phone with a cracked screen (December 2026). The photos and the raw text read from them stay out of git (`app/test-fixtures/real/`). Five of them are in the tests with every amount and the district replaced (`test-fixtures/ocr/ys-*.json`).
- **Other platforms:** real courier earnings screenshots are practically absent from the open web; store listings are marketing images and forum posts give figures as text (searched 2026-12-10).
- **Bank layouts:** these are generic, so bank screenshots are a dependable input for every platform.

### OCR regression fixtures

`test-fixtures/ocr/*.json` is raw ML Kit output read on the emulator: six synthetic images and five photos of the real courier app. `test-fixtures/ocr-ios/*.json` is what Apple's Vision reads from the images in `test-fixtures/scans/`: the same six, three store samples, five look-alikes of the courier app and five samples tilted by 1.5 to 3.5 degrees. `test-fixtures/ocr-web/*.json` is what the browser version reads from the same images. `ocr-fixtures.test.ts` checks that every parser change still gives the verified results on all three.

The two readers differ. Vision reads `LT` as `LI` or `IT` and `₺` as `$` or `€`, and it often calls a tilted line level. The parser accepts the first two; for the third, `TextLines.swift` measures the tilt of the photo from where its characters sit.

In development builds, the photo screen logs `OCR_JSON …` for each image, so a new real photo can become a test case in one step.

### Money rules

- Amounts are stored as integer kuruş.
- Net = gross + tips − one-off expenses − share of monthly fixed costs. Income tax is excluded, and the app says so.
- **Monthly fixed costs** (Bağ-Kur, accountant, insurance, chamber fee) are entered once.
  - They are spread evenly over the days of the month, worked or not, and charged up to today. A past day's net therefore never changes when the month ends.
  - Nothing is charged before the first record in the ledger. A courier who starts on the 23rd does not begin with a loss.
  - An amount can be changed from any month on (Bağ-Kur rises every January). The old amount ends the month before.
- **Net per hour and per package:** some days lack their hours, because platforms do not show them on every screen. These figures use only the entries that have hours (or packages), and each entry carries the same share of the costs as its share of the income. Summary, Today and Compare say how many entries lack their hours; a tap opens the newest one.
- **Days worked:** a bank payout or a week's total covers several days, so it is not counted as one worked day and does not stand for its weekday.
- **VAT:** some couriers are paid with VAT included. With that switch on, the 20 % inside the platform income is set aside every day as a cost, and a VAT payment entered later is not counted again.
- **After midnight:** until 04:00 the app still offers the evening before as today.
- **Receipts add up:** figures are shown in whole lira, and the net is worked out from the rounded lines above it.
- **Dates:** a record cannot be saved on a day that has not come yet. A date without a year on a photo ("31 Aralık", read on 1 January) belongs to the year before when it would lie ahead.
- **Compare tab:** the costs of the entries with hours are split across platforms and weekdays by hours worked. The tab ranks them by net per hour.
  - **District:** an entry can carry the district worked, typed once and then picked from the recent ones. Spelling differences ("Kadıköy", "kadikoy") count as one district, shown in the spelling used most often (Turkish letters win a tie). Entries without a district are left out of that ranking; a district whose entries have no hours is listed with its income and no figure per hour.
  - **Time of day:** an entry can carry a start time. Its hours are split over five parts of the day (06–11, 11–15, 15–18, 18–23, 23–06), and its income is spread by minutes. A shift that starts at 17:00 and lasts four hours counts one hour in the afternoon and three in the evening.
- **Typed numbers:** a comma is the decimal mark and a dot separates thousands, as in amounts: "1.250" km is 1250, "85,5" is 85.5. A dot not followed by groups of three digits still reads as a decimal ("85.5"); litres always read a dot as a decimal. Hours take "8,5" or "8:30". A field that cannot be read, a negative amount, a zero income or an amount over 1.000.000 TL is refused with a message, never saved as zero or empty.
- **Cost per kilometre:** fuel, maintenance and tyres divided by the kilometres entered. Summary says so when some entries have no kilometres.

### Income tax estimate

The app gives an estimate only. The screens say so next to every figure and point to an accountant.

- **Methods:** the courier picks the simplified method (basit usul), the real method (gerçek usul) or "don't know". Simplified-method business income is exempt (GVK mükerrer 20/A). "Don't know" shows no tax figure.
- **Real method:** the 2026 brackets for non-wage income apply: 15 / 20 / 27 / 35 / 40 %, with limits at 190k / 400k / 1M / 5.3M TL ([Tebliğ Seri No. 332](https://www.alomaliye.com/2025/12/31/gelir-vergisi-genel-tebligi-seri-no-332-gvk-332/)). The young entrepreneur exemption is optional: 400,000 TL in 2026 ([source](https://www.muhasebenews.com/2026-yili-genc-girisimci-vergi-tesviki-uygulamasi/)).
- **Calculation:** the year's profit to date is scaled to twelve months over the days since the year's first record (at least 30), so a courier who started in December is not averaged over the whole year. In the first 60 days of a year the last 365 days are used instead. The tariff gives an effective rate, and that rate is applied to the selected period.
- **Assumptions:** Bağ-Kur is already a cost, and provisional tax is a prepayment of the same annual tax. The rules live in `src/features/tax/tax.ts`, one entry per year.

### Subscription (switched off)

The plan is a free tier (daily entries, summaries for the last 30 days) and a paid tier (full history, comparison, tax estimate, backup export). The rules are in `src/features/premium/plan.ts`, and the screens ask `can('…')` before showing a paid part. `PAYWALL_ENABLED` is `false`, so today every feature is open and the subscription screen sells nothing. No billing library is installed: `store.ts` is the single interface a billing adapter will implement. Restoring a backup is never locked. `docs/abonelik.md` lists the steps and the decisions that are the owner's (price, trial, store products).

### Reminder

An optional evening reminder, three days ahead at most: a courier who does not open the app after three gets no more until the next visit. A day that already has an earning is skipped. It is a notification of the phone itself; no server sends it.

### Weekly card

The card is an image of the last seven days (a calendar week would be empty on a Monday): net, net per hour and per package, days worked and the best platform. It is shared through the system share sheet. "Hide amounts" leaves only days, hours and packages, as the switch says, so a courier can post it in a group.

### Backup

The backup is one file that the courier sends wherever they like. The share menu does not report a cancelled share, so the app asks whether the file was kept before it writes down the date; after 30 days without a backup, Today shows a reminder. A password is optional:

- With a password, the file is encrypted on the phone: PBKDF2 (600,000 rounds) turns the password into a key, and AES-256-GCM (`expo-crypto`) encrypts the text. The key is made in a small native module (`modules/password-key`), because the same work in JavaScript took over nine seconds. A wrong password or a damaged file is refused.
- The password is stored nowhere, so a forgotten one cannot be reset. The screen says so.
- Without a password the file is readable by anyone who has it. The screen says that too.
- Backups from earlier versions still open.

Rules and tests: `src/features/backup-lock.ts`, `src/features/backup.test.ts`.

### Browser version

![The browser version at iPhone size: the step before the introduction, Today, photo entry, summary](docs/ekran/tarayici.png)

[paket-basi.expo.app](https://paket-basi.expo.app) runs the app in a browser, so that a courier with an iPhone can try it before there is an Apple account. On an iPhone it has to be put on the home screen first (Safari › Paylaş › Ana Ekrana Ekle) and used from there: Safari keeps the records of a home screen app apart from those of the page, and clears a page's after a week without a visit. So on an iPhone the page starts with those steps, before the introduction.

What differs from the phone app:

- **Records** are in that browser, on that device. Nothing is uploaded; the address only serves the files of the app. A backup made here opens in the phone app, and the other way round.
- **Photos** are read in the browser by Tesseract, which is served from the same address. It has no lira sign and reads one as a digit or a letter, so `modules/text-reader/src/lira.web.ts` finds the signs by their shape first. Of the 19 made-up samples, 18 give the same entries as Apple's reader; in the other one, a tilted receipt, the amount is right and the litres are not (6.15 instead of 6.75).
- **Missing:** the reminder, sending a photo from the gallery's share menu, the shortcuts behind the icon, and the app's own update check.
- **One tab at a time:** a second tab cannot open the ledger; it says so and offers to try again. A private window has no room for records.

Three things Safari does its own way, each found by running the page on a simulated iPhone:

- **Keyboard:** it can cover the page without making it shorter. A few lines in `app/public/index.html` shorten the page, so the save button stays above the keys.
- **Photo picker:** it opens only in the tap itself. The button on the first screen opens it, and the photo screen takes over what was chosen (`src/features/scan/camera.web.ts`).
- **Home line:** expo-router reports no safe area in a browser. `src/device/SafeArea.web.ts` puts the real one back.

The parts that differ are in files ending in `.web.ts(x)`, next to the ones for the phones; most are in `src/device/`. The phone builds contain none of it.

```sh
cd app
npm run web           # development
npm run web:export    # writes dist/web
npx eas-cli deploy --export-dir dist/web --prod
npx eas-cli workflow:run .eas/workflows/safari.yml   # walks through the live page in Safari
```

The last command builds nothing. It starts a simulated iPhone at Expo, opens the live page in Safari, writes an earning, reads two made-up photos, closes and opens the page again, puts it on the home screen and uses it from there (`app/.maestro/safari/`). Its pictures are in the run's artifact; look at them, because the run goes on when a part fails. It takes about six of the free plan's 60 workflow minutes a month. The page has not been tried on a real iPhone yet.

### Project structure

```
app/
  modules/text-reader/      Expo native module: ML Kit (Kotlin) + Vision (Swift)
  modules/password-key/     Expo native module: backup password to encryption key
  modules/shortcuts/        Expo native module (iPhone): the icon shortcut that was tapped
  plugins/                  Expo config plugins: colour of Android's own dialogs, icon shortcuts, name in the iPhone's share menu
  src/app/                  Screens (expo-router): first launch, tabs, income/expense forms, photo entry, fixed costs, backup
  public/                   Page, manifest and icon of the browser version
  src/device/               What a phone and a browser do differently: dialogs, files, sharing, theme, error notes
  src/ui/                   Theme (light and dark), typeface, cards, buttons, charts, icons
  src/features/ledger/      Types, SQLite schema and queries, summaries (calc.ts)
  src/features/scan/        OCR text → draft (parse.ts, statement.ts, rider.ts), draft ↔ form (draft.ts), picked photos (batch.ts)
  src/features/tax/         Income tax estimate (rules per year)
  src/features/premium/     Free and paid rules, the store interface, the lock card
  src/features/             Daily reminder, backup, first launch, appearance, rating prompt, list of recent errors
  src/legal/                Privacy policy, terms, licences; publisher details in yayinci.json
  src/lib/                  Money and date helpers (Turkish formats)
  test-fixtures/scans/      Synthetic earnings screens and receipts (HTML + PNG)
  .maestro/                 Steps of the iPhone walk-through
  scripts/drive-android.js  Emulator helper: screenshot, tap by text
  scripts/demo-backup.js    80 days of made-up records as a backup file
  scripts/make-store-images.js  Images of both stores from docs/ekran
  scripts/make-icons.js         App icons: normal, dark, tinted, notification
  scripts/make-legal-pages.js   Web pages of the privacy policy and the terms
  scripts/make-licenses.js      Licences of the libraries in the app
  scripts/web-files.js          Text reader, typeface and licences for the browser version
  scripts/read-text-mac.swift   Reads images with Apple's Vision on a Mac, with the app's own code
.github/workflows/iphone.yml    Runs the iPhone build in a simulator
```

Stack: Expo SDK 58, React Native 0.88, TypeScript (strict), expo-router, expo-sqlite, expo-image-picker, expo-notifications.

### Run

```sh
cd app
npm install
npm test            # 332 unit tests: money, dates, form input checks, summaries, districts, time of day, OCR parsing, courier app screens, bank statements, real-OCR fixtures, drafts, backup and its password, tax, subscription rules, database migrations
npm run typecheck   # writes the typed routes (.expo/types) with `expo customize tsconfig.json`, then runs tsc; a stale .expo/types makes plain tsc fail
npx eslint src modules plugins metro.config.js
npx expo run:android   # needs a development build: the text reader is a native module, so Expo Go cannot run it
```

On the Windows emulator, `adb reverse` did not work. The fix is to point the debug build at Metro through the emulator's host alias: set the app's `debug_http_host` to `10.0.2.2:<port>`.

### Build a file for a real phone

```sh
cd app
npx expo prebuild --platform android --no-install   # wipes android/; put local.properties back afterwards
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a -Pexpo.useLegacyPackaging=true
```

The APK lands in `app/android/app/build/outputs/apk/release/`. It is signed with the debug key, so it is for trying only: the store version will not install over it. Move the records with the in-app backup.

### Verified on the emulator (2026-12-24)

- **First launch:** all four steps, with two platforms switched off, two monthly bills entered and the 21:00 reminder chosen.
- **Real courier photos:** three photos picked first, then two more. The hours joined the right day, six days were saved in one tap, and picking the same list again added nothing. The app pointed out the one misread package count (6 instead of 16).
- **Made-up photos:** an earnings screen, a fuel receipt and a lunch receipt, saved together. The day's net matched a hand calculation (2,420 − 366 − 160 − 408 = 1,486 TL).
- **Bank statement:** four rows became cards, two unrelated rows were skipped, and a weekly payout next to daily entries was flagged as counted twice.
- **Backup:** with a password it takes about 1.4 seconds. Mismatched passwords and a wrong password are refused. A file encrypted outside the app (Node's own PBKDF2 and AES) opens, so the format is the standard one. Restoring replaced the records after a confirmation.
- **Update:** installing a new build over the old one kept the records.
- **After the rename (2026-12-29):** the update kept the records, the links behind the shortcuts opened their screens, a photo shared from Google Photos was read, and two backups opened: one made under the old name and one with a password under the new name.
- **Reminder:** the notification came at its time (emulator clock moved forward), set itself again for the next day, and tapping it opened the photo picker.
- **Shared photos:** a photo sent from the gallery was read with the app closed and with it open; a second one joined the first.
- **Shortcuts:** holding the app's icon shows three; "Kazanç yaz" and "Fiş çek" opened the right screens.
- **Camera refused twice:** the message then offers the phone's settings, and the button opens them.
- **Android closing the app behind its camera** (done on purpose): the photo taken meanwhile is found and read at the restart, also when a shortcut had opened the camera; leaving the camera without a photo just shows the screen. Expo's own way of handing that photo back does not work here, see `app/src/features/scan/camera.ts`.
- **Leaving with something typed:** the earning, expense and monthly payment forms ask; "Kal" keeps the text, "Çık" leaves.
- **A monthly payment with a name of its own:** added, listed and opened again; ending it asks for the last month paid. A second payment of a kind already in the list is pointed out. This form broke in the release build only, see `eslint.config.js` for the rule that now prevents it.
- **A damaged ledger file:** the error screen came up, a backup was restored from it, and the damaged file was put aside, not deleted.
- **VAT switched on:** the figures on Today and Summary matched a hand calculation (58,265 + 540 − 9,711 − 14,825 = 34,269 TL).
- **A month later (clock moved to January 2027):** the card asking for a new backup came up, and the tax screen went on with the 2026 brackets.
- **Erase everything:** asks twice, then the app starts from the introduction.
- **Text at twice the size and a screen 800 dp wide:** every tab and the forms were looked at; what was cut off has been fixed.
- **Entries by hand:** an income added and deleted, an expense added, a yearly fee turned into its monthly share; the totals matched.
- **Screens:** every screen in the light theme; the tabs, forms and weekly card in the dark theme too.

**After the rename (2026-12-29),** on a fresh install: a backup made under the old name was restored (66 earnings, 55 expenses), three photos were read and saved with the same figures as before, and the new name was checked in the launcher, the photo picker, the share window, Settings, the terms and the weekly card.

### Verified on a simulated iPhone (2026-12-24)

There is no Mac here, so `.github/workflows/iphone.yml` installs the simulator build on one of GitHub's Macs, walks through the app with the steps in `app/.maestro/` and keeps a screenshot of each. It runs only when asked, because Mac minutes count tenfold:

```sh
cd app && npx eas-cli@latest build --platform ios --profile ios-simulator
gh workflow run iphone.yml -f build=<URL of the finished build>
```

- **First launch:** all four steps, the notification question, the monthly bills.
- **Photos:** an earnings screen, a fuel receipt with its litres and a lunch receipt, read by Apple's own text reader and saved together.
- **By hand:** an earning, an expense and a monthly payment, with the keyboard open.
- **Backup:** a plain backup and one with a password were restored (66 earnings, 55 expenses), into an empty ledger and over an old one. One with a password was made and saved to the phone's files.
- **Shared photos:** the app stands in the share menu of Photos under its own name; the photo sent from there was read, and pointed out as already saved.
- **Reminder:** it came at 21:00 with the app closed, and tapping it opened the photo picker.
- **Screens:** every tab and settings screen, light and dark, with 80 days of records. The figures are the same as on Android; the iPhone images for the App Store (`docs/magaza/gorseller/`) come from this run. The build is from earlier that day: the notice about a second payment of the same kind and the camera fix came after it.

**Not verified yet:** the iPhone build under the new name (its images of Today and the weekly card are older: no net per package, and the card still says "Kurye Defteri"), an urgent fix sent through EAS Update, a courier's own phone, a real iPhone (its camera and the shortcuts behind the app's icon above all), opening on the iPhone a backup that was saved there, and real screens of couriers who work for Trendyol Go, Getir or Migros Hemen.

## Demand-test calculator

![Calculator filled with sample data](docs/hesaplayici.png)

A single static page in Turkish (`hesaplayici/`). The courier enters one month of figures and sees monthly net, net per hour, net per package and the cost share. Nothing is stored or sent. Before deploying, fill `AYAR.formAdresi` (a "notify me" sign-up form) and `AYAR.goatcounter` (a usage counter) in `index.html`. Tests: `cd hesaplayici && node --test calc.test.js`.
