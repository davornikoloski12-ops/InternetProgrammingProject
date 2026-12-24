# DEVLOG – AutoCare

One entry per working session: what was done, problems, decisions, and **which AI help was used**.

## AI use – how I made this project

I made AutoCare with the help of **Claude (Anthropic)** and some other AI tools. This section explains my part, what the AI did, and how I checked its work.

### My part

- **The idea and the car.** I chose to build an app for our own family car, a **VW Passat B8 2016 1.6 TDI**, so that it works with real data and real problems instead of invented ones.
- **The real data.** I provide the facts about the car:
  - we bought it in **2020 at 182,395 km**
  - it has **302,628 km** now (2026-12-25)
  - the oil change history (date and km of each oil and oil-filter change)
  - fuel is bought at Makpetrol in different towns (Skopje, Gostivar and others)
  - my own check of the diesel price (88 MKD per litre on 2026-12-10)
- **The decisions.** After my professor's feedback, I decided:
  - what the app must calculate: real fuel consumption, when the next service is due, and unusual changes in costs
  - which hard parts to build
  - how the app should behave for our car
- **Directing the work.** I asked for every change and decided whether it fit. Examples:
  - the current diesel price is pre-filled on new fill-ups
  - the app knows the car was **bought used**, so services aren't counted from 0 km
  - the example data uses realistic towns and our real mileage
  - this documentation describes the work
- **Checking and testing.** I ran the app in the browser, looked through the pages and results, and compared the numbers with what I know about our car.

### What the AI did

- **Code:**
  - the first prototype (layout, pages, styling)
  - the three algorithms: fuel consumption (A), service forecast (B) and unusual changes (C)
  - the import validator
  - the unit tests
- **Example data:** it generated `demo-records.json`, an invented but realistic history used only to show the calculations. It is clearly marked as an example, and the real data is in `real-records.json`.
- **Documentation:** it helped write the README, this DEVLOG and the revised proposal.

**Other AI tools** gave me smaller help while building the app.

### How I checked the AI's work

- I checked the diesel price myself, and it matched the app.
- The app's calculations are covered by **40 unit tests** (all passing), run with `npm run test:ci`.
- The tests and browser checks found real problems, and they were fixed. They are listed in the session entries below. One example: the tests showed that the **timing belt fell due after we bought the car**, which is something I need to check in our records.
- Invented data is always kept separate from real data and labelled as an example.

### What is still my work to do

- enter our real service history and fuel receipts
- confirm the exact purchase date and the timing belt change
- add tests built from our real records

## 2026-12-09 – Proposal feedback
- The professor's feedback: the project needs a real car with real data, a real hard part with unit tests, export/import with validation, a route with a parameter, loading/empty/error states, accessibility, a DEVLOG, AI disclosure and a timeline.
- Decision: the car is our **VW Passat B8 2016 1.6 TDI (88 kW)**. The hard parts are **A (consumption)** and **B (service forecast)**, with **C (anomalies)** as an extra.

## 2026-12-10 – Revised proposal and rebuild
- **What I did:** rebuilt the app around the professor's feedback, with these results:
  - removed the invented dataset; `real-records.json` now holds only our Passat and its service intervals
  - algorithms A, B and C and the import validator, as pure TypeScript with 36 unit tests (all passing)
  - new pages: `/vehicles/:id` and Settings & backup (export, import with preview and an error list)
  - loading, error and retry states, and a warning when Local Storage is blocked
  - accessibility: a dialog component with focus trap, Esc and focus return; a skip link; labels; aria-live messages
- **Service schedule for the 1.6 TDI (DCXA/DCZA):**
  - timing belt every 210,000 km
  - air filter every 90,000 km or 72 months
  - brake fluid first at 36 months, then every 24
- **AI help used:** Claude made the tests from my instructions, and looked up the service schedule.
- **Problem found by a test:** the "recent driving" rate was measured from a reading *outside* the 90-day window, so it gave the long-term rate. Fixed by starting from the oldest reading inside the window.
- **Problem found in the browser:** the "Save reading" button was invisible on the dark dashboard card (white text on a white button). The cost chart also showed a "MKD 1" axis when there was no data. Both fixed.
- The test fixtures in `test-fixtures.ts` are **hand-made example logs**, not real receipts. They are to be replaced with excerpts of our real records.

## 2026-12-10 – Real mileage, fuel price and the used-car rule
- **What I did:**
  - Added our real facts: we bought the car in 2020 at **176,000 km**, and it has **280,000 km** now. They went into `real-records.json` as `purchaseDate`/`purchaseMileage` (June 2020 assumed, exact month still to check) and an odometer reading of 280,000 km on 2026-12-10. That gives about **43.6 km a day, around 15,900 km a year**.
  - Checked the diesel price myself on 2026-12-10: **88 MKD per litre** (Eurodiesel BS, the maximum price set by RKE from 2026-12-08, which Makpetrol charges).
  - Added a "Current diesel price" setting (default 88) that pre-fills the price on a new fill-up. Before this, the first fill-up started at 0.
  - Added a `demo-records.json` with an **invented, clearly labelled example history**, built around our real mileage, with fill-ups in Skopje, Gostivar, Tetovo, Ohrid, Kičevo, Veles and Kumanovo. It shows the calculations until our real records are entered. `real-records.json` stays real.
- **Decision – algorithm B for a car bought used:** before, a service with no record was counted from 0 km, so the oil showed "overdue by 265,000 km". Now a service with no record is assumed done on schedule up to the purchase, and counted from there. The purchase also counts as an odometer reading. 4 new unit tests (40 in total, all passing).
- **Problem found by a test:** the **timing belt (210,000 km) fell due after we bought the car**, so it must be in our records, or it is overdue by 70,000 km. I need to check this.
- **AI help used:** Claude helped me with the code changes, the unit tests and the example data from my instructions.

## 2026-12-25 – Real oil change history and corrected mileage
- **What I did:**
  - Corrected the mileage: we bought the car in 2020 at **182,395 km** (not 176,000), and it has **302,628 km** on 2026-12-25. The old reading of 280,000 km on 2026-12-10 was a rough estimate and is removed. Since the purchase that is 120,233 km, about **50 km a day, around 18,300 km a year**.
  - Entered **8 oil and oil-filter changes** in `real-records.json`: 2021-04-14 (196,842 km), 2022-03-03 (211,106), 2023-01-19 (225,793), 2023-10-27 (241,218), 2024-08-16 (256,006), 2025-06-11 (270,731), 2026-03-22 (285,892) and 2026-12-18 (301,964). The gaps are 14,264–16,072 km, which fits the 15,000 km interval.
  - There are no receipts for the costs, so I used **estimated costs**: the typical price of 5W-30 VW-approved oil (2,800–3,500 MKD), an oil filter (450–750 MKD) and labour (400–700 MKD), rising from 3,800 MKD in 2021 to 5,200 MKD in December 2026. Each record says "Estimated cost, not from a receipt".
- **Result in the app:** the oil change is now counted from the real last change (301,964 km), so the next one is due at 316,964 km, around **20 Aug 2027** at the current ~60 km a day (the 12-month limit, 2027-12-18, comes later). The other services still have no records, so the used-car rule applies to them and they show as overdue, the timing belt included, until their records are entered.
- **Checks:** the file passes the import validator (no errors), and all 40 unit tests still pass.
- **AI help used:** Claude entered the records into the JSON file, ran the validator and the tests, and updated the README and this DEVLOG.

### Still to do (owner: me)
- [x] Current odometer: 302,628 km (2026-12-25); bought 2020 at 182,395 km (corrected from the first estimate of 280,000 / 176,000 km)
- [ ] Set the exact purchase date, real first-registration date, plate and engine code (Vehicles → Edit)
- [ ] **Check the timing belt**: was it changed at about 210,000 km? Find the invoice
- [ ] Check the service book: fixed or flexible (LongLife) oil service? Adjust the Oil Change interval
- [x] Enter the oil changes (8, from 2021-04-14 to 2026-12-18)
- [ ] Replace the estimated oil change costs with the real ones if the invoices turn up
- [ ] Enter the other services: air filter, cabin filter, fuel filter, brake fluid, timing belt, technical inspection, registration, insurance
- [ ] Enter the fuel receipts (date, odometer, litres, price, full or partial)
- [ ] Add unit tests built from excerpts of the real log, with the expected values worked out by hand
- [ ] Export the real data and commit it as `public/data/real-records.json`
- [ ] Deploy to Netlify; Lighthouse accessibility check
