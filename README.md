# Kurye Kazanç Defteri

An earnings and expense log for self-employed motorcycle couriers in Turkey. Delivery platforms show couriers their gross pay. This app shows what is left after fuel, maintenance, social security, the accountant and other costs: net for the day, week, month and year, net per hour and net per package.

**The courier does not have to type.** They take a screenshot of the platform's earnings screen, or a photo of a fuel or service receipt. In the evening they pick these photos in the app. The app reads the text **on the phone** and turns each photo into an income or expense entry. The courier checks the numbers and taps "save all".

## Status

| Part | Status |
| --- | --- |
| Mobile app (`app/`): photo entry, manual entry, monthly fixed costs, summaries, comparison, reminder, backup | Built. Verified end to end on the Android emulator (2026-12-10). |
| iOS | Same code; the Vision text reader is written but not yet built or run on an iPhone. |
| Tax estimate, subscription, shareable weekly card, earnings map | Not started |
| Demand-test calculator (`hesaplayici/`) | Built and tested; not deployed |

## App

| Today | Photo entry | Summary | Compare |
| --- | --- | --- | --- |
| ![Today](docs/app-bugun.png) | ![Photo entry](docs/app-tara.png) | ![Summary](docs/app-ozet.png) | ![Compare](docs/app-karsilastir.png) |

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
- Text recognition runs offline and nothing leaves the phone. Reading platform apps directly (screen reading, accessibility access) is deliberately not used.

### Money rules

- Amounts are stored as integer kuruş.
- Net = gross + tips − one-off expenses − share of monthly fixed costs. Income tax and VAT are excluded, and the app says so.
- **Monthly fixed costs** (Bağ-Kur, accountant, insurance, chamber fee) are entered once.
  - A finished month's costs are spread over the days worked that month.
  - The current month is charged by calendar day, up to today. So the first workday of a month does not carry the whole month, and mid-month figures compare costs to date with income to date.
- **Compare tab:** costs are split across platforms and weekdays by hours worked. The tab ranks them by net per hour.

### Project structure

```
app/
  modules/text-reader/      Expo native module: ML Kit (Kotlin) + Vision (Swift)
  src/app/                  Screens (expo-router): tabs, income/expense forms, photo entry, fixed costs
  src/features/ledger/      Types, SQLite schema and queries, summaries (calc.ts)
  src/features/scan/        OCR text → draft (parse.ts), draft ↔ form (draft.ts)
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
npm test            # 61 unit tests: money, dates, summaries, OCR parsing, drafts, backup
npx tsc --noEmit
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

**Not verified yet:** real platform screenshots (their exact layouts are unknown), restoring from backup on a device, tapping the reminder notification, and anything on iOS.

## Demand-test calculator

![Calculator filled with sample data](docs/hesaplayici.png)

A single static page in Turkish (`hesaplayici/`). The courier enters one month of figures and sees monthly net, net per hour, net per package and the cost share. Nothing is stored or sent. Before deploying, fill `AYAR.formAdresi` (a "notify me" sign-up form) and `AYAR.goatcounter` (a usage counter) in `index.html`. Tests: `cd hesaplayici && node --test calc.test.js`.
