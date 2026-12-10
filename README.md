# Kurye Kazanç Defteri

An earnings and expense log for self-employed motorcycle couriers in Turkey. Delivery platforms show couriers their gross pay. This project shows what is left after fuel, maintenance, social security, the accountant and other costs: monthly net, net per hour and net per package.

## Current status

The project is at the **demand test** stage. Nothing gets built until a one-week test shows that couriers want this.

| Step | What | Status |
| --- | --- | --- |
| 0 | Quick market scan (competitors, platform features, regulation) | Done (2026-12-10) |
| 0 | Web calculator for the demand test (`hesaplayici/`) | Built and tested; not deployed yet |
| 0 | Five courier interviews; sharing in courier groups | Not started |
| 1 | Mobile app, work package 1 (daily log, expenses, summary) | Waits on the demand test |

**Go criterion for the app:** at least 100 people use the calculator and at least 20 sign up to be notified.

## Demand-test calculator

![Calculator filled with sample data](docs/hesaplayici.png)

A single static page in Turkish. The courier enters one month of figures: gross pay, tips, days, hours, packages and costs. The page shows:

- monthly net, excluding income tax and VAT
- net per hour and net per package
- the share of income that goes to costs

Nothing is stored or sent anywhere: the calculation runs in the browser. Turkish number formats work as typed: `100.000`, `1.500,50` and `8,5` are all read correctly.

```mermaid
flowchart LR
  A[Courier enters a month of figures] --> B[calc.js: hesapla]
  B --> C[Net, net per hour, net per package, cost share]
  C --> D[Notify me link: sign-up form]
  B -. first calculation .-> E[GoatCounter event: usage count]
```

### Files

| File | Purpose |
| --- | --- |
| `hesaplayici/index.html` | The page: form, result card and settings (`AYAR`) |
| `hesaplayici/calc.js` | Pure calculation and number parsing; runs in the browser and in Node |
| `hesaplayici/calc.test.js` | Unit tests: a typical month, zero hours or packages, no costs, bad input, Turkish formats, costs above income |

### Run and test

```sh
cd hesaplayici
node --test calc.test.js   # 6 tests
# open index.html in a browser; no build step
```

### Before deploying

Fill in two values in `AYAR` in `index.html`:

- `formAdresi`: the "notify me" sign-up form (for example, a Google Form). The button stays hidden while this is empty. If the list will receive commercial messages, the sign-up needs explicit consent and İYS registration.
- `goatcounter`: a GoatCounter site code. It counts visits and the first calculation per visit, with no cookies.

Any static host works, for example GitHub Pages or Netlify.

## Planned app (after the demand test)

- React Native + Expo, Android and iOS. Offline: no account, no server.
- Daily log (platform, hours, packages, gross, tips, district) and expenses, including monthly recurring costs.
- Summaries by week, month and year. Comparison by platform, weekday and time slot.
- Tax estimate, clearly labelled as an estimate and checked by an accountant before release.
- Free core and a monthly subscription.
- Phase two: an anonymous, opt-in district × time-slot earnings map.
