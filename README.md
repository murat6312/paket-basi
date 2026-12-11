# Kurye Kazanç Defteri

An earnings and expense log for self-employed motorcycle couriers in Turkey. Delivery platforms show couriers their gross pay. This app shows what is left after fuel, maintenance, social security, the accountant and other costs: net for the day, week, month and year, net per hour and net per package.

**The courier does not have to type.** They take a screenshot of the platform's earnings screen, or a photo of a fuel or service receipt. In the evening they pick these photos in the app. The app reads the text **on the phone** and turns each photo into an income or expense entry. The courier checks the numbers and taps "save all".

## Status

| Part | Status |
| --- | --- |
| Mobile app (`app/`): photo entry, manual entry, monthly fixed costs, summaries, comparison, reminder, backup | Built. Verified end to end on the Android emulator (2026-12-10). |
| Income tax estimate (2026 brackets), shareable weekly card, app icon | Built and verified on the emulator (2026-12-10) |
| District and start time on an entry, comparison by district and time of day, cost per kilometre | Built. Unit tests, type check, lint and the Android and iOS JavaScript bundles pass; not yet run on an emulator or phone. |
| iOS | Same code. An EAS iOS simulator build is the compile check; not yet run on an iPhone. |
| Subscription | App side built with sales switched off: nothing is locked and nothing can be bought (`docs/abonelik.md`). Not yet run on a device. |
| Earnings map (shared, across couriers) | Not started. It needs a server and consent; the Compare tab ranks the courier's own districts on the phone. |
| Store listing, privacy policy, data safety answers | Turkish drafts in `docs/magaza/`; what is left before publishing is in `docs/yayin-kontrol-listesi.md`. |
| Demand-test calculator (`hesaplayici/`) | Built and tested; not deployed |

## App

| Today | Photo entry | Summary | Compare |
| --- | --- | --- | --- |
| ![Today](docs/app-bugun.png) | ![Photo entry](docs/app-tara.png) | ![Summary](docs/app-ozet.png) | ![Compare](docs/app-karsilastir.png) |

| Tax estimate | Weekly card |
| --- | --- |
| ![Tax estimate](docs/app-vergi.png) | ![Weekly card](docs/app-paylas.png) |

All figures in the screenshots come from synthetic test images (`app/test-fixtures/scans/`), not from real couriers.

### How photo entry works

```mermaid
flowchart LR
  A[Screenshot or receipt photo] --> B[Photo picker, multi-select<br/>no gallery permission]
  B --> C[TextReader native module<br/>ML Kit on Android, Vision on iOS]
  C --> D[Lines with positions]
  D --> E[parseScan: rows, keywords, amounts]
  E --> F{Kind}
  F -->|earnings screen| G[Income draft: platform, gross, tip, packages, hours, date]
  F -->|receipt| H[Expense draft: type, total, liters, date]
  F -->|unclear| I[Expense draft 'other' with the largest amount]
  G & H & I --> J[Editable card; duplicates flagged]
  J --> K[(SQLite on the phone)]
```

- **Rows:** OCR lines on the same visual row are joined, so a label on the left and an amount on the right belong together. A value printed under its label is also found.
- **Amounts:** Turkish formats (`1.234,56`, `₺2.100`, `*399,97`, `1 234,50`). Dates and clock times are never read as money.
- **Earnings screens:** the platform is recognized by name. The total comes from labels such as "Toplam kazanç", "Kazanç" or "Hakediş". When the listed parts add up to the total, the tip is kept apart, so it is not counted twice. Packages and hours are also read ("9 sa 15 dk", "7:30", "8,5 saat").
- **Receipts:** the type comes from keywords (fuel brands and words such as "benzin" or "motorin" mean fuel; "servis" or "zincir" mean maintenance). The amount comes from the TOPLAM line, never TOPKDV. Liters are read for fuel.
- **Date:** read from the photo first, then from the screenshot's file name or EXIF, then today.
- Text recognition runs offline. The photo and the text read from it stay on the phone, and the app's own code makes no network call. On Android, Google's ML Kit library sends Google diagnostics and usage metrics about itself (device model, app version, a per-installation ID, timings, error codes), according to Google's ML Kit data disclosure page; the Play data safety form has to declare that (`docs/magaza/veri-guvenligi-formu.md`).
- Reading platform apps directly (screen reading, accessibility access) is deliberately not used.

### Bank and wallet statements

![Bank statement scan](docs/app-banka.png)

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

### Real-image research (2026-12-10)

- **Earnings screens:** real courier earnings screenshots are practically absent from the open web. Store listings are marketing images:
  - [Yemeksepeti Express Kurye](https://play.google.com/store/apps/details?id=com.logistics.rider.yemeksepeti), 100K+ installs: its listing shows an order card, not earnings.
  - [Getir MDU](https://play.google.com/store/apps/details?id=com.getir.mdu), 100K+ installs: its listing shows menus.
  - Forum posts give figures as text.
- **Bank layouts:** these are generic, so bank screenshots are the most dependable input.
- **Downloaded images:** store images are kept out of git (`app/test-fixtures/real/`, made with `scripts/play-info.js`) because others own them.
- **New courier-only trackers** found in the same search, each with 10+ installs: [Motokasa](https://play.google.com/store/apps/details?id=com.aistudio.kuryekasasi.trkxmp) and [Kurye Cebi](https://play.google.com/store/apps/details?id=com.ga66studios.kurye_cebi) (both November 2026), and "kurye kazanç".

### OCR regression fixtures

`test-fixtures/ocr/*.json` is the raw ML Kit output for the six synthetic images, read on the emulator. `ocr-fixtures.test.ts` checks that every parser change still gives the results verified on the device. In development builds, the photo screen logs `OCR_JSON …` for each image, so a new real photo can become a test case in one step.

### Money rules

- Amounts are stored as integer kuruş.
- Net = gross + tips − one-off expenses − share of monthly fixed costs. Income tax and VAT are excluded, and the app says so.
- **Monthly fixed costs** (Bağ-Kur, accountant, insurance, chamber fee) are entered once.
  - A finished month's costs are spread over the days worked that month.
  - The current month is charged by calendar day, up to today. So the first workday of a month does not carry the whole month, and mid-month figures compare costs to date with income to date.
- **Compare tab:** costs are split across platforms and weekdays by hours worked. The tab ranks them by net per hour.
  - **District:** an entry can carry the district worked, typed once and then picked from the recent ones. Spelling differences ("Kadıköy", "kadikoy") count as one district, shown in the spelling used most often (Turkish letters win a tie). Entries without a district are left out of that ranking; a district whose entries have no hours is listed with its income and no figure per hour.
  - **Time of day:** an entry can carry a start time. Its hours are split over five parts of the day (06–11, 11–15, 15–18, 18–23, 23–06), and its income is spread by minutes. A shift that starts at 17:00 and lasts four hours counts one hour in the afternoon and three in the evening.
- **Typed numbers:** a comma is the decimal mark and a dot separates thousands, as in amounts: "1.250" km is 1250, "85,5" is 85.5. A dot not followed by groups of three digits still reads as a decimal ("85.5"); litres always read a dot as a decimal. Hours take "8,5" or "8:30". A field that cannot be read, a negative amount, a zero income or an amount over 1.000.000 TL is refused with a message, never saved as zero or empty.
- **Cost per kilometre:** fuel, maintenance and tyres divided by the kilometres entered. Summary says so when some entries have no kilometres.

### Income tax estimate

The app gives an estimate only. The screens say so next to every figure and point to an accountant.

- **Methods:** the courier picks the simplified method (basit usul), the real method (gerçek usul) or "don't know". Simplified-method business income is exempt (GVK mükerrer 20/A). "Don't know" shows no tax figure.
- **Real method:** the 2026 brackets for non-wage income apply: 15 / 20 / 27 / 35 / 40 %, with limits at 190k / 400k / 1M / 5.3M TL ([Tebliğ Seri No. 332](https://www.alomaliye.com/2025/12/31/gelir-vergisi-genel-tebligi-seri-no-332-gvk-332/)). The young entrepreneur exemption is optional: 400,000 TL in 2026 ([source](https://www.muhasebenews.com/2026-yili-genc-girisimci-vergi-tesviki-uygulamasi/)).
- **Calculation:** the year's profit to date is scaled to twelve months over the days since the year's first record (at least 30), so a courier who started in December is not averaged over the whole year. The tariff gives an effective rate, and that rate is applied to the selected period.
- **Assumptions:** platform payouts are entered without VAT, Bağ-Kur is already a cost, and provisional tax is a prepayment of the same annual tax. The rules live in `src/features/tax/tax.ts`, one entry per year.

### Subscription (switched off)

The plan is a free tier (daily entries, summaries for the last 30 days) and a paid tier (full history, comparison, tax estimate, backup export). The rules are in `src/features/premium/plan.ts`, and the screens ask `can('…')` before showing a paid part. `PAYWALL_ENABLED` is `false`, so today every feature is open and the subscription screen sells nothing. No billing library is installed: `store.ts` is the single interface a billing adapter will implement. Restoring a backup is never locked. `docs/abonelik.md` lists the steps and the decisions that are the owner's (price, trial, store products).

### Weekly card

The card is a square image of the last seven days (a calendar week would be empty on a Monday): net, net per hour, days worked and the best platform. It is shared through the system share sheet. "Hide amounts" leaves only days, hours and packages, as the switch says, so a courier can post it in a group.

### Project structure

```
app/
  modules/text-reader/      Expo native module: ML Kit (Kotlin) + Vision (Swift)
  src/app/                  Screens (expo-router): tabs, income/expense forms, photo entry, fixed costs
  src/features/ledger/      Types, SQLite schema and queries, summaries (calc.ts)
  src/features/scan/        OCR text → draft (parse.ts), draft ↔ form (draft.ts)
  src/features/tax/         Income tax estimate (rules per year)
  src/features/premium/     Free and paid rules, the store interface, the lock card
  src/features/             Daily reminder, JSON backup
  src/lib/                  Money and date helpers (Turkish formats)
  test-fixtures/scans/      Synthetic earnings screens and receipts (HTML + PNG)
  scripts/drive-android.js  Emulator helper: screenshot, tap by text
```

Stack: Expo SDK 58, React Native 0.88, TypeScript (strict), expo-router, expo-sqlite, expo-image-picker, expo-notifications.

### Run

```sh
cd app
npm install
npm test            # 226 unit tests: money, dates, form input checks, summaries, districts, time of day, OCR parsing, bank statements, real-OCR fixtures, drafts, backup, tax, subscription rules, database migrations
npm run typecheck   # writes the typed routes (.expo/types) with `expo customize tsconfig.json`, then runs tsc; a stale .expo/types makes plain tsc fail
npx expo lint
npx expo run:android   # needs a development build: the text reader is a native module, so Expo Go cannot run it
```

On the Windows emulator, `adb reverse` did not work. The fix is to point the debug build at Metro through the emulator's host alias: set the app's `debug_http_host` to `10.0.2.2:<port>`.

### Verified on the emulator (2026-12-10)

- Picked four test images at once:
  - Earnings screen 1: gross 2,450, tip 120, 9.25 h and 38 packages, all read correctly.
  - Earnings screen 2: gross 1,840.75, tip 60, 7.5 h and 27 packages, all read correctly. The first run read the hours wrong (a date on the shift row was taken as a time); it is fixed and covered by a test.
  - Fuel receipt: 399.97 TL, 7.812 L.
  - Service receipt: 1,500 TL, filed as maintenance.
- "Save all" stored four records. Today, week and month totals matched hand calculations.
- Monthly fixed costs, manual entry with pre-filled platform and hours, edit and delete, a daily reminder at 21:00 (alarm scheduled), JSON backup export (file contents checked) and the camera flow all work.

- Restore from a backup file picked in Downloads: an entry added after the backup disappeared and the earlier records stayed.
- The reminder notification fired, after moving the emulator clock past its window. The alarm is inexact (up to 1 hour late) because the exact-alarm permission is deliberately not requested. Tapping the notification opened the photo picker.
- Tax settings screen, tax lines on Summary, the weekly card with and without amounts, and sharing it as an image.

**Not verified yet:** real platform screenshots (their exact layouts are unknown) and running on an iPhone.

### Added on 2026-12-11, not yet run on a device

District and start time (entry form and photo cards), the two new Compare rankings, cost per kilometre, the subscription screen and its locks, the privacy note in Settings, and schema migration 2. They were checked without a device: `npm test`, `npx tsc --noEmit`, `npx expo lint`, and `npx expo export` for Android and iOS (the JavaScript bundles build). The database tests run the real schema and queries on Node's built-in SQLite (Node 22.5 or newer; skipped on older versions), including an update from the first release's schema. `docs/yayin-kontrol-listesi.md` lists what to try on the emulator.

## Demand-test calculator

![Calculator filled with sample data](docs/hesaplayici.png)

A single static page in Turkish (`hesaplayici/`). The courier enters one month of figures and sees monthly net, net per hour, net per package and the cost share. Nothing is stored or sent. Before deploying, fill `AYAR.formAdresi` (a "notify me" sign-up form) and `AYAR.goatcounter` (a usage counter) in `index.html`. Tests: `cd hesaplayici && node --test calc.test.js`.
