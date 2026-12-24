# DEVLOG – AutoCare

My notes from working on the project: what I did each session, what went wrong, and where I used AI.

## How I used AI

I used Claude (Anthropic) for most of the code, and a few other AI tools for small things.

**What I did myself:**
- Picked the idea: an app for our own family car, a VW Passat B8 2016 1.6 TDI, so it works with real numbers instead of made-up ones.
- Gave the facts about the car: bought in 2020 at 182,395 km, 302,628 km now, the dates and km of our oil changes, and where we fill up (Makpetrol, mostly Skopje and Gostivar).
- Checked the diesel price myself (88 MKD/L on 10 Dec).
- Decided what the app should calculate after the professor's feedback (real consumption, next service date, unusual cost changes) and how it should work for our car, for example that it was bought used.
- Tested it in the browser and compared the results with what I know about the car.

**What Claude did:**
- Wrote the code: the pages and layout, the three algorithms (consumption, service forecast, anomalies), the import validator and the unit tests.
- Made the example data in `demo-records.json`. It's invented and labelled as an example; the real data is in `real-records.json`.
- Helped me write the README, this DEVLOG and the revised proposal.

**How I checked it:** I ran the 40 unit tests (`npm run test:ci`, all pass), clicked through every page, and checked the numbers against our car. A few bugs came up this way; they're in the entries below.

## 9 Dec – Proposal feedback

The professor said the project needs a real car with real data, a proper hard part with unit tests, export/import with validation, a route with a parameter, loading/empty/error states, accessibility, a DEVLOG, AI disclosure and a timeline.

I picked our Passat. Hard parts: A (fuel consumption) and B (service forecast), with C (anomalies) as an extra.

## 10 Dec – Rebuild

Rebuilt the app around the feedback:
- removed the old invented dataset, so `real-records.json` only has our car and its service intervals
- algorithms A, B, C and the import validator as plain TypeScript, 36 tests at this point
- new pages: `/vehicles/:id` and Settings & backup (export, import with preview and error list)
- loading/error/retry states, and a warning if Local Storage is blocked
- accessibility: dialogs with focus trap, Esc and focus return, skip link, labels, aria-live messages

Service intervals for the 1.6 TDI (DCXA/DCZA), which Claude looked up for me: timing belt every 210,000 km, air filter every 90,000 km or 72 months, brake fluid first at 36 months and then every 24.

Bugs:
- A test showed the "recent driving" rate started from a reading outside the 90-day window, so it was really the long-term rate. Fixed.
- In the browser the "Save reading" button was invisible on the dark dashboard card (white on white), and the cost chart showed a "MKD 1" axis with no data. Fixed both.

The test fixtures (`test-fixtures.ts`) are hand-made example logs, not our receipts.

## 10 Dec – Mileage, fuel price, used car

- Added a first rough mileage: bought in 2020 at about 176,000 km, about 280,000 km now. (Corrected on 25 Dec.)
- Diesel price: 88 MKD/L (Eurodiesel BS, the RKE maximum price from 8 Dec, which Makpetrol charges). Added a "Current diesel price" setting that pre-fills new fill-ups, because they used to start at 0.
- Claude made `demo-records.json`, an invented example history with fill-ups in towns around Macedonia, so the calculations can be shown before our real records are in.
- Problem: services with no record were counted from 0 km, so the oil showed "overdue by 265,000 km". Changed it so a service with no record is assumed done on schedule until we bought the car, and counted from there. 4 new tests, 40 in total.
- The tests showed the timing belt (210,000 km) was due after we bought the car, so either it was changed or it's very overdue. I need to check.

## 25 Dec – Oil changes and correct mileage

- Corrected the mileage: bought at 182,395 km, 302,628 km on 25 Dec. Removed the old 280,000 km reading. That's about 50 km a day on average.
- Added our 8 oil changes, from 14.04.2021 (196,842 km) to 18.12.2026 (301,964 km).
- I don't have the receipts, so the costs are estimates (typical price of oil, filter and labour that year, 3,800–5,200 MKD). Each record says so.
- The app now puts the next oil change at 316,964 km, around 20 Aug 2027. The other services have no records yet, so they show as overdue.
- Claude put the records into the JSON file, ran the validator and tests (all pass), and updated the README.

## Still to do
- [ ] Exact purchase date, first registration, plate and engine code (Vehicles → Edit)
- [ ] Find out if and when the timing belt was changed
- [ ] Check if the oil service is fixed or LongLife, and adjust the interval
- [ ] Enter the other services: air, cabin and fuel filter, brake fluid, timing belt, inspection, registration, insurance
- [ ] Real oil change costs, if I find the invoices
- [ ] Enter the fuel receipts
- [ ] Tests built from our real records
- [ ] Deploy to Netlify and run a Lighthouse accessibility check
