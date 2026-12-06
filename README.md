# FiscalFlow: The Secret Life of a Dollar

An interactive narrative in development about U.S. federal receipts, spending, deficits, and federal debt. The revenue chart, spending prediction-and-reveal chapter, spending-function chart, deficit chart, debt chart, and decade chart are interactive; the budget challenge and open exploration are marked as future work.

## Run locally

Serve the repository root with any static HTTP server, then open the local address. For example, with Node.js and an installed `http-server`, run `npx http-server .`. All site asset paths are relative for GitHub Pages. The page itself remains navigable without JavaScript.

## Structure

- `index.html`: narrative content, landmarks, and visualization containers.
- `css/style.css`: shared design tokens, responsive layouts, and reduced-motion styles.
- `js/script.js` and `js/revenue.js`: frontend entry point and the revenue chart module.
- `js/flow.js` and `js/sankey-data.js`: FY2026 guided funding flow and its validated accounting bridge. `js/spending-bars.js` preserves the earlier spending-function chart for possible reuse.
- `js/deficit.js`: annual receipts and net outlays, with the deficit as the band between them and a separate scale for spending per $100 of receipts.
- `js/debt.js`: fiscal years 2018–2026. Each year pairs the Table 9 deficit with the change in principal debt held by the public. The FY2026 stock splits that principal into debt held by the public and intragovernmental holdings.
- `js/history.js`: fiscal years 2016–2026 at once. Receipts and net outlays are lines; the deficit is columns on a separate scale. A second view shows six function shares of net outlays. Scrolling between the two story steps switches the view on a wide screen.
- `js/prediction.js`, `js/spending-data.js`, and `js/prediction-state.js`: prediction interaction, validated FY2026 spending data, and shared in-memory prediction state. Later chapters can use `getPredictions()` and `onPredictionsChange()` from the state module; state lasts for the page session and is not stored or sent elsewhere.
- `data/MTS_fiscal_data.csv`: original Treasury Table 9 snapshot.
- `data/SFD_SchedFedDebtMo_20161201_20261130.csv`: Schedules of Federal Debt. The debt chart uses September 30 principal balances, in millions of dollars in the source.
- `scripts/validate-data.js` and `scripts/EDA.js`: validation and exploratory analysis; run with Node.
- `scripts/test-sankey.mjs`: checks the funding bridge and signed adjustments (`node scripts/test-sankey.mjs`).
- `scripts/test-spending.mjs`: checks spending reconciliation, invalid input data, and shared state (`node scripts/test-spending.mjs`).
- `docs/FISCALFLOW_SPEC.md`, `docs/DATA_VALIDATION.md`, and `docs/EDA.md`: project plan, data checks, and exploratory findings.
- `docs/NARRATIVE_DESIGN.md`: communication intent, annotation choices, and remaining narrative limitations.

## Data and methodology

The spending and revenue source is the [U.S. Treasury Monthly Treasury Statement, Table 9](https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/). Annual values use September fiscal-year-to-date records; monthly analysis uses current-month values. Negative offsets are retained. Debt principal comes from the Schedules of Federal Debt. The chart uses the September 30 principal balance, not the sum of monthly borrowings. The planned analysis uses nominal dollars and does not trace individual tax payments to spending. See the validation notes for coverage, reconciliation, and limitations. The budget challenge is planned as hypothetical static arithmetic, not a forecast.

The revenue chart uses D3 7.9.0 loaded from jsDelivr, so it requires an internet connection. The interface uses DM Sans and DM Serif Display from Google Fonts, with local system fallbacks. Team information and visualization inspiration acknowledgments should be added before submission as they become available.
