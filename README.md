# AutoCare – Car Maintenance and Expense Tracker

**Live site:** https://auto-car-care-davor.netlify.app

AutoCare is an Angular application I developed for tracking the maintenance, fuel consumption and expenses of our family car. The main vehicle used in the project is a **Volkswagen Passat B8 (2016), 1.6 TDI, 88 kW / 120 HP, manual transmission**.

I chose this car because I wanted to build something based on a vehicle I actually know. The application uses its available mileage and maintenance information, while also allowing new fuel and service records to be added over time.

The main things I wanted the application to do were:

- Calculate fuel consumption using mileage and fuel records.
- Show when the next maintenance should be done.
- Warn about unusual changes in fuel consumption or expenses.
- Keep track of how much the car costs per month and per kilometre.

## Running the application

To start the project locally, use these commands:

```bash
npm install
npm start
```

The application will be available at `http://localhost:4200`.

Other useful commands:

```bash
npm test           # Run unit tests in Chrome
npm run test:ci    # Run tests once without opening the browser
npm run build      # Create the production build
```

The project requires Node.js 20.19+ or 22+.

## Main calculations

One of the main parts of AutoCare is the calculations behind the fuel and maintenance records. I kept these functions in separate TypeScript files inside `src/app/core/`. This makes them easier to test and update without depending directly on Angular.

### A. Fuel consumption – `fuel-consumption.ts`

The application calculates fuel consumption by comparing two full fuel tanks. If the driver makes a partial fill-up, those litres are included in the next calculation.

I also added checks because fuel records are not always entered perfectly. For example:

- Duplicate receipts are ignored.
- An odometer reading lower than an earlier one is treated as an error.
- A fill-up larger than the tank capacity (66 L) is rejected.
- Partial fill-ups without a starting full tank are not used.
- Very long distances between fill-ups are checked for possible missing records.
- Consumption outside the 3–12 L/100 km range is marked for review.

The application separates reliable and unreliable results. Only reliable segments are used for the average, and the user can see why a particular record was excluded.

### B. Service forecast – `service-forecast.ts`

This part estimates when the next maintenance will be needed.

It uses the vehicle's mileage readings from fuel records, maintenance records and manually entered readings. The recent driving average is calculated using the last 90 days. If there isn't enough information, the application uses the longer-term average.

For each service, the application checks the mileage interval and the time interval. Whichever comes first determines the next due date.

Because our Passat was bought second-hand, I also had to account for its mileage before we owned it. The car was purchased in 2020 at 182,395 km. For services without an available history, the application uses the purchase mileage as a starting reference and estimates previous scheduled maintenance where appropriate.

For example, the oil service uses a 15,000 km interval in the fixed-service configuration. The timing belt has a separate 210,000 km reference interval, so its status needs to be checked against the actual replacement history.

The application also converts the remaining mileage into an estimated calendar date using the average distance driven per day.

### C. Anomaly detection – `anomalies.ts`

I added this feature to help identify changes that might otherwise go unnoticed.

It compares recent reliable fuel records with earlier ones. It uses the median and MAD (median absolute deviation) to calculate a normal range.

When consumption or fuel costs increase noticeably, the application can show a warning. It also tries to distinguish between increased fuel consumption and a higher fuel price.

This is useful because a more expensive fill-up does not always mean that the car is using more fuel.

## Import and data validation

The import function is handled by `validate-backup.ts`.

Before an imported file is saved, the application checks its structure and contents. It verifies the schema version, required fields, data types, dates, numbers, unique IDs and vehicle references.

It also checks that mileage readings do not go backwards.

If the file contains errors, the application displays them so the user can correct the information. It does not import an invalid file partially.

## How the application stores data

I used Angular signals through `DataService` to manage the application data.

The main data includes:

- Vehicles
- Fuel records
- Maintenance records
- Odometer readings
- Service schedules
- Settings

The application uses `computed()` to update the calculations when the information changes. An `effect()` is used to save the data in Local Storage.

There is no separate backend or database. The information stays in the browser, and the user can use the backup section to export or import it as a JSON file.

## Vehicle data

The main vehicle in the application is our family Passat.

**Vehicle details:**
- Model: Volkswagen Passat B8
- Year: 2016
- Engine: 1.6 TDI
- Power: 88 kW / 120 HP
- Transmission: Manual
- Purchase year: 2020
- Mileage at purchase: 182,395 km
- Mileage on 25 December 2026: 302,628 km

The file `public/data/real-records.json` contains the vehicle information and the maintenance schedule used by the application.

The service intervals are based on the available manufacturer's maintenance information for the 1.6 TDI engine. They include:

- Oil and oil filter changes.
- Timing belt replacement.
- Air filter replacement.
- Brake fluid replacement.
- Regular inspection, registration and insurance.

I entered eight oil service records covering April 2021 to December 2026. Since I don't have all the original invoices, their costs are estimates. They range from 3,800 to 5,200 MKD, including oil, filter and labour.

The mileage and current odometer reading are based on the information available about our car. Other service details, especially the timing belt history, still need confirmation.

### Example data

The project also contains `public/data/demo-records.json`.

This file is only for demonstration and testing. It contains example fuel and service records so the user can see how the calculations work without having to enter everything manually.

The example history is based on an earlier mileage estimate, so it should not be confused with the current Passat records.

It can be loaded from **Settings & Backup → Load example data**. The original dataset can be restored using **Reset to the original dataset**.

New fuel and maintenance records can also be entered directly through the application.

## Main application requirements

The following features were included during development:

| Requirement | Implementation |
|---|---|
| Route with parameter | `/vehicles/:id` with a vehicle not-found page |
| Loading state | Spinner while data is loading |
| Error state | Error message with a Try Again option |
| Empty state | Messages and actions when there are no records |
| Local Storage | Saves application data in the browser |
| Import and export | JSON backup with validation |
| Responsive design | Sidebar changes to a menu on smaller screens |
| Accessibility | Skip link, labels, visible focus and keyboard support |
| Dialogs | Focus trap, Escape key and focus return |
| Notifications | Status messages using `aria-live` |
| Tests | Unit tests in `src/app/core` |
| Hosting | Netlify configuration with SPA redirect |

I checked the layout at 390 px and 1360 px to see how it behaves on smaller and larger screens.

## Testing

I used unit tests to check the main calculations and the import validation.

To run the tests:

```bash
npm run test:ci
```

At the latest test run, all **40 tests passed**.

I also tested the application in the browser and went through the main pages, forms and settings. During this process, I found and corrected several problems with the fuel calculation, dashboard button visibility, empty chart and service forecast.

The test examples in `test-fixtures.ts` are manually prepared data used to check different situations. They are not actual fuel receipts.

## AI tools used

I used Claude (Anthropic) and a few other AI tools during development. They helped with some coding tasks, debugging, checking calculations and improving the documentation.

I reviewed the suggestions and tested the changes before using them in the project. The vehicle information, project idea and decisions about the features are based on my own work and the information available to me.

More details about the development process and AI assistance are included in `DEVLOG.md`.

