# AutoCare – maintenance and costs of our family's Passat

AutoCare is an Angular app for one real car: our **Volkswagen Passat B8 (2016), 1.6 TDI, 88 kW / 120 hp**. It is built around the car's real service book, fuel receipts and the manufacturer's service schedule. It answers four questions:

- What is our **real** fuel consumption, and which numbers can we trust?
- **When**, as an actual date, is the next service due?
- Has something changed, such as consumption or cost per km rising suddenly, and **why**?
- What does the car cost us per month and per km?

## Running it

```bash
npm install
npm start          # http://localhost:4200
npm test           # unit tests (Chrome)
npm run test:ci    # unit tests, headless, single run
npm run build      # production build → dist/autocare/browser
```

Requires Node.js 20.19+ or 22+.

## The hard part: three algorithms

All three are plain TypeScript functions in `src/app/core/`. They don't depend on Angular and each has its own `.spec.ts` unit tests.

### A. Fuel consumption from a messy log (`fuel-consumption.ts`)

Consumption can only be measured **between two full tanks**. Partial fills are added to the next full tank. Every segment is checked and marked *reliable* or *not reliable*, with the reason:

| Check | What it catches |
|---|---|
| Same date, odometer and litres twice | a receipt typed in twice → ignored |
| Odometer lower than an earlier one | a typo → that record is skipped and the chain continues |
| Litres more than the tank (66 L) | a wrong receipt |
| Partial fill before the first full tank | no starting point → ignored |
| Distance longer than the fuel could cover | a **forgotten fill-up** |
| Result outside 3–12 L/100km | a missing fill-up, or a tank that wasn't really full |

The average uses **only reliable segments**, weighted by distance. The app shows unreliable segments in yellow with the reason.

### B. Predicting the next service date (`service-forecast.ts`)

1. `estimateDriving` works out **km per day** from every dated odometer reading: fill-ups, services and manual readings. It uses the last 90 days, and falls back to the long-term average if there is too little recent data. It also estimates today's odometer reading.
2. `forecastService` takes each service interval (km, months, or both):
   - The countdown starts from the last record of that service. If there is no record, it starts from the new car, using the *first interval* where one exists (brake fluid: first after 36 months, then every 24).
   - Our car was **bought used** (2020, at 182,395 km). With no record, a service is assumed done on schedule by the previous owner up to the purchase, and counted from there. Km and time are placed separately: oil every 15,000 km → last before purchase at 180,000 → due at 195,000. The timing belt (210,000 km) fell due *after* the purchase, so it stays due at 210,000.
   - The km limit becomes a date: today + remaining km ÷ km per day.
   - The earlier of the km date and the time date wins, and the app shows which one it was.
   - When recent and long-term driving differ, it shows a range ("between 29 Jan and 10 Feb").

### C. Spotting unusual changes (`anomalies.ts`)

Each reliable segment is compared with the segments before it. "Normal" is the **median ± a robust spread** (MAD). A segment is flagged when it is at least 15% above normal **and** outside that spread. The reason separates the two causes: *consumption went up*, or *consumption is normal but the fuel price went up*.

### Import validation (`validate-backup.ts`)

The import is all-or-nothing. It checks the schema version, required fields and their types, ISO dates, numbers ≥ 0, unique ids, that every record points to an existing vehicle, and that odometers never go backwards. If anything is wrong, every error is listed and nothing is imported.

## State management

`DataService` holds everything in **Angular signals**:
- Writable signals hold the data: `vehicles`, `fuel`, `maintenance`, `odometer`, `schedules` and `settings`.
- `computed()` signals run algorithms A, B and C, so the results update automatically when the data changes.
- One `effect()` saves to Local Storage.

Components only read signals and call service methods.

## Data

- `public/data/real-records.json` contains the Passat and the manufacturer's service intervals for the 1.6 TDI (DCXA/DCZA):
  - timing belt every 210,000 km
  - air filter every 90,000 km or 72 months
  - brake fluid first at 36 months, then every 24
  - an oil service, plus yearly inspection, registration and insurance

  It also holds the purchase (2020, 182,395 km), the current odometer (302,628 km on 2026-12-25) and the oil change history: 8 oil and oil-filter changes from April 2021 to December 2026, with date and km. There are no receipts for their costs, so each has an **estimated** cost (3,800–5,200 MKD, the typical price of oil, filter and labour that year), and the record says so.

  Source for the manufacturer's intervals: [Haynes maintenance plan for the Passat Mk8 1.6 TDI](https://uk.haynes.com/de/pages/maintenance-plans-car-volkswagen-passat-mk8-2015-2025).
- **The fuel and service records are entered from the real receipts and service book**, through the app or into the JSON file. No records are invented.
- `public/data/demo-records.json` is **example data, not real**: an invented but internally consistent service and fuel history (16 services since 2020, 12 fill-ups from June to December 2026), built around our earlier mileage estimate (176,000 km in 2020, 280,000 km in December 2026) for demonstrating the calculations. Load it with **Settings & backup → Load example data**, and go back with **Reset to the original dataset**.
- There is no backend. Data lives in Local Storage, and **Settings & backup** exports or imports everything as one JSON file.

## Required elements

| Requirement | Where |
|---|---|
| Route with a parameter | `/vehicles/:id` (`pages/vehicle-detail`), with a "not found" state |
| Loading / empty / error states | Spinner on start. Error with **Try again** if the data can't load. A warning if Local Storage is blocked. Empty states with an action on every list. The import error list. |
| Responsive | Sidebar → menu on phones, tables scroll sideways. Checked at 390 px and 1360 px. |
| Accessibility | Skip link, `aria-current` in the menu, labels on every input. Dialogs with focus trap, Esc and focus return. Status shown in text as well as colour. `aria-live` toasts. Visible focus ring. |
| Tests | `*.spec.ts` in `src/app/core` |
| Hosting | Netlify (`netlify.toml` + SPA redirect) |

I built AutoCare with help from AI tools.

- **Claude (Anthropic)** helped me design and write the app:
  - the Angular pages
  - the three algorithms and their unit tests
  - the import validation
  - looking up the service intervals and the current diesel price
  - the example data
  - this documentation
- I also used **some other AI tools** for smaller help while building the app.

The car, its real mileage and the decisions about what the app should do are mine. I checked and tested what the AI tools produced before keeping it. Every session, with the AI help used, is listed in `DEVLOG.md`.
