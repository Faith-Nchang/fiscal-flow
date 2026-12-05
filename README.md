# FiscalFlow: The Secret Life of a Dollar

An interactive narrative in development about U.S. federal receipts, spending, and deficits. The revenue chapter includes an interactive annual receipts chart; the remaining visualization and interaction areas are marked as future work.

## Run locally

Serve the repository root with any static HTTP server, then open the local address. For example, with Node.js and an installed `http-server`, run `npx http-server .`. All site asset paths are relative for GitHub Pages. The page itself remains navigable without JavaScript.

## Structure

- `index.html`: narrative content, landmarks, and visualization containers.
- `css/style.css`: shared design tokens, responsive layouts, and reduced-motion styles.
- `js/main.js` and `js/revenue.js`: frontend entry point and the revenue chart module.
- `data/MTS_fiscal_data.csv`: original Treasury Table 9 snapshot.
- `scripts/validate-data.js` and `scripts/EDA.js`: validation and exploratory analysis; run with Node.
- `docs/FISCALFLOW_SPEC.md`, `docs/DATA_VALIDATION.md`, and `docs/EDA.md`: project plan, data checks, and exploratory findings.

## Data and methodology

The source is the [U.S. Treasury Monthly Treasury Statement, Table 9](https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/). Annual values use September fiscal-year-to-date records; monthly analysis uses current-month values. Negative offsets are retained. The planned analysis uses nominal dollars and does not trace individual tax payments to spending. See the validation notes for coverage, reconciliation, and limitations. The budget challenge is planned as hypothetical static arithmetic, not a forecast.

The revenue chart uses D3 7.9.0 loaded from jsDelivr, so it requires an internet connection. The interface uses DM Sans and DM Serif Display from Google Fonts, with local system fallbacks. Team information and visualization inspiration acknowledgments should be added before submission as they become available.
