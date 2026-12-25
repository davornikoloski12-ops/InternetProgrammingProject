# DEVLOG – AutoCare

My notes from working on the project: what I did each session, what went wrong, and where I used AI.

## How I used AI

I used Claude (Anthropic) for part of the code, and a few other AI tools for small things.

**What I did myself:**
Picked the idea: an app for our own family car, a VW Passat B8 2016 1.6 TDI, so it works with real numbers instead of made-up ones.

Gave the facts about the car: bought in 2020 at 182,395 km, 302,628 km now, the dates and km of our oil changes, and where we fill up (Makpetrol, mostly Skopje and Gostivar).

Checked the diesel price myself (88 MKD/L on 10 Dec).

Tested it in the browser and compared the results with what I know about the car.

**What Claude did:**

Helped with some code improvements and debugging.

Assisted with organizing the project structure and refining the calculations.

Reviewed the example data and suggested improvements.

Helped improve the documentation and overall presentation of the project.

**How I checked it:** I ran the 40 unit tests (`npm run test:ci`, all passed with no problen), clicked almost through every page, and checked the numbers against our car. A few bugs came up this way; they're in the entries below.

##  Proposal feedback

 professor i listen to you about the project that needs a real car with real data, a proper hard part with unit tests, export/import with validation, a route with a parameter, loading/empty/error states, accessibility, a DEVLOG, AI disclosure and a timeline.

I picked our Passat. Hard parts: A (fuel consumption) and B (service forecast), with C (anomalies) as an extra.

##  Rebuild

Rebuilt the app around the feedback:

removed the old invented dataset, so `real-records.json` only has our car and its service intervals

 algorithms A, B, C and the import validator as plain TypeScript, 36 tests at this point

 new pages: `/vehicles/:id` and Settings & backup (export, import with preview and error list)

 loading/error/retry states, and a warning if Local Storage is blocked

 accessibility: dialogs with focus trap, Esc and focus return, skip link, labels, aria-live messages

## Bugs:
A test showed the "recent driving" rate started from a reading outside the 90-day window, so it was really the long-term rate. Fixed.

 In the browser the "Save reading" button was invisible on the dark dashboard card (white on white), and the cost chart showed a "MKD 1" axis with no data. i fiixed  them both.

The test fixtures (`test-fixtures.ts`) are hand-made example logs, not our receipts.

##  Mileage, fuel price, used car

i added a first rough mileage: bought in 2020 at about 176,000 km, about 280,000 km now. (Corrected on 25 Dec.)

Diesel price: 88 MKD/L (Eurodiesel BS, the RKE maximum price from 8 Dec, which Makpetrol charges). Added a "Current diesel price" setting that pre-fills new fill-ups, because they used to start at 0.

 Claude made `demo-records.json`, an invented example history with fill-ups in towns around Macedonia, so the calculations can be shown before our real records are in.

 Problem: services with no record were counted from 0 km, so the oil showed "overdue by 265,000 km". Changed it so a service with no record is assumed done on schedule until we bought the car, and counted from there. 4 new tests, 40 in total.

 The tests showed the timing belt (210,000 km) was due after we bought the car, so either it was changed or it's very overdue. I need to check.

## Oil changes and correct mileage

- Corrected the mileage: bought at 182,395 km, 302,628 km on 25 Dec. Removed the old 280,000 km reading. 

 Added our 8 oil changes, from 14.04.2021 (196,842 km) to 18.12.2026 (301,964 km).

I don't have the receipts, so the costs are estimates (typical price of oil, filter and labour that year, 3,800–5,200 MKD). i saw that each record says so.

The app now puts the next oil change at 316,964 km, around 20 Aug 2027. The other services have no records yet, so they show as overdue.

I  put the records into the JSON file, ran the validator and tests, and updated the README and also i putted the link notify.

## fixing the problem ##

1. Fixing the odometer bug

2. 
- one km reading typed too high (1,008,000 instead of 100,800)
- the old code compared each reading with the highest one so far
- result: all the CORRECT fill-ups after it were marked as wrong, the wrong one wasn't
- the km-per-day forecast also broke

3. 
- I added a new function called `findOdometerTypos` in `odometer.ts`.
- It checks the mileage records and keeps the readings that make sense in increasing order. If a reading looks wrong, it treats it as a possible mistake.
- I used it in two places: fuel consumption (A) and the driving estimate for service dates (B).

4. 
- First, I ran the test before fixing the problem and 1 test failed because it marked two correct readings as mistakes.
- After I fixed it, I ran the tests again and all 42 passed.

5. 
Claude helped me mainly with the odometer issue. It explained the idea behind keeping the longest sequence of mileage readings that always increases and helped with the code for `odometer.ts` and its tests. It also gave me some suggestions for fixing the problem. I made the changes in the project, fixed a few small mistakes, and ran the tests to check if everything worked. At first, 1 test failed, but after the fixes, all 42 tests passed.

## 2026-12-25 – Live link in the README
- i added the link  because anyone who opens the repo can try the app right away, without installing it. it connects the code on GitHub with the live app on neetlify.

## 2026--12-25 - Fixing KM on the live site ##

## what and whu:
- On the live site I saw 280,000 km instead of 302,628 km.
The app used the old copy of the data saved in the browser and never checked the newer real-records.json.

## how ## 
- The app now remembers two fingerprints (hashes): which version of the data file the saved copy came from, and what the copy looked like before the user changed anything.

## tests ##
- 7 tests for the decision (dataset-sync.spec.ts)
7 tests for DataService (data.service.spec.ts), which had no tests before
56 tests in total, all of them passed 

## ai help ##
- i found the code that was on the site, after that i asked ai tool just to make sure that i was right after that i write the code and test it and commited at the end.