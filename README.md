# AutoCare – Car Maintenance & Expense Tracker

Internet Programming project – an Angular web app that tracks the maintenance, fuel and costs of our family's real car.

> **Status:** in progress. The Angular code is added in the next commits. Checkpoint: **Dec 14** (working skeleton, deployed). Final submission: **Dec 27**.

## The car

| | |
|---|---|
| Car | Volkswagen Passat B8 (2016) |
| Engine | 1.6 TDI, 88 kW / 120 hp, diesel |
| Odometer | 286,898 km (10 Dec 2026) |

The app is built around the car's **real** service book, fuel receipts and the manufacturer's service schedule, not invented data.

## What it will answer

- What is our **real** fuel consumption, and which numbers can we trust?
- **When** is the next service due, as a date?
- Has consumption or cost per km suddenly gone up, and **why**?
- What does the car cost us per month and per km?

## The hard part

1. **Fuel consumption from a messy real log.** Consumption is measured only between two full tanks, and partial fills are added to the next full one. Forgotten fill-ups, duplicate receipts and odometer typos are detected, and unreliable numbers are marked with the reason.
2. **Predicting the next service date.** Services are due by km or time, whichever comes first. The app estimates km per day from the odometer readings, so "15,000 km" becomes "around 29 January", and it updates as driving changes.
3. **Anomaly detection (extra).** It flags a sudden rise in consumption or cost per km and explains the cause.

This logic is written as plain TypeScript functions with unit tests.

## Technologies

Angular 20 (standalone components, signals for state), TypeScript, HTML/CSS, Angular Router (including `/vehicles/:id`), Local Storage with JSON export/import and validation, Jasmine/Karma unit tests, Netlify hosting.

## Manufacturer service schedule (1.6 TDI, DCXA/DCZA)

| Service | Interval |
|---|---|
| Timing belt | every 210,000 km |
| Air filter | every 90,000 km or 72 months |
| Brake fluid | first at 36 months, then every 24 months |

Source: [Haynes maintenance plan, Passat Mk8 1.6 TDI](https://uk.haynes.com/de/pages/maintenance-plans-car-volkswagen-passat-mk8-2015-2025)

## AI use

This project is built with help from Claude (Anthropic). Which parts the AI did and which I did are recorded in `DEVLOG.md`, which is added with the code.
