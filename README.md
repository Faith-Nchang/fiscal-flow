# FiscalFlow: The Secret Life of a Dollar

Fiscal Flow is an interactive guide to the U.S. federal budget for readers with no prior budget knowledge. Trillion-dollar totals can be hard to interpret, so the story asks a familiar question: for every $100 the government collects, how much does it spend?

Using U.S. Treasury data from FY2016–FY2026, readers compare revenue sources and spending categories, see how the deficit changed, and explore fiscal years of their choice. A budget simulator lets them adjust receipts and spending and see which choices widen or narrow the gap. The simulator illustrates hypothetical arithmetic trade-offs; it is not a forecast or a policy recommendation.

**Team:** Faith Nchang and Dillon Monkam

## Run locally

From the repository root, run `python -m http.server 8000`, then open `http://localhost:8000/`. Any static HTTP server works. Asset paths are relative for GitHub Pages; no build step or backend is required. The page remains navigable without JavaScript, but its visualizations require JavaScript and an internet connection for D3.

## Structure

- `index.html`: narrative content, landmarks, and visualization containers.
- `css/style.css`, `css/budget.css`, and `css/explorer.css`: shared design tokens and chapter styles, responsive layouts, and reduced-motion styles.
- `js/script.js` and `js/revenue.js`: frontend entry point and the revenue chart module.
- `js/flow.js` and `js/sankey-data.js`: FY2026 guided funding flow and its validated accounting bridge. `js/spending-bars.js` preserves the earlier spending-function chart for possible reuse.
- `js/deficit.js`: FY2026 deficit story, including a per-$100 unit view, national totals, and the prediction callback.
- `js/debt.js`: privately held Treasury ownership on June 30, 2026. Scrolling the chapter moves from the full set of groups to a closer view of each one.
- `js/history.js`: fiscal years 2016–2026 on one chart. Money earned and money spent are labeled on the lines. Scrolling moves from the baseline, to the spending climb (shaded from the March 2020 pandemic declaration to the May 2023 end of the public health emergency), to the years the deficit widened, to a stack of everything in money spent (with net interest as the top layer), to shaded stretches of the record.
- `js/prediction.js`, `js/spending-data.js`, and `js/prediction-state.js`: prediction interaction, validated FY2026 spending data, and shared in-memory prediction state. Later chapters can use `getPredictions()` and `onPredictionsChange()` from the state module; state lasts for the page session and is not stored or sent elsewhere.
- `js/budget-simulator.js`, `js/budget-model.js`, and `js/budget-results.js`: hypothetical budget controls, accounting, and results.
- `js/explorer.js`, `js/explore-data.js`, and `js/explorer-layout.js`: independent exploration, annual data selection, and chart-label layout.
- `data/MTS_fiscal_data.csv`: original Treasury Table 9 snapshot.
- `data/SFD_SchedFedDebtMo_20161201_20261130.csv`: Schedules of Federal Debt. The ownership chapter uses the June 30, 2026 principal held by the public, in millions of dollars in the source.
- `data/TB_OFS2EstimatedOwnershipUSTreasurySecurities_20220101_20261231.csv`: Treasury Bulletin estimated ownership. The chart uses the June 30, 2026 privately held groups. The file is in billions; the chart shows trillions.
- `scripts/validate-data.js` and `scripts/EDA.js`: validation and exploratory analysis; run with Node.
- `scripts/test-sankey.mjs`, `test-gap.mjs`, `test-narrative.mjs`, `test-budget.mjs`, and `test-explorer.mjs`: automated accounting and data checks. Run each with Node, for example `node scripts/test-sankey.mjs`.
- `docs/FISCALFLOW_SPEC.md`, `docs/DATA_VALIDATION.md`, and `docs/EDA.md`: project plan, data checks, and exploratory findings.
- `docs/NARRATIVE_DESIGN.md`: communication intent, annotation choices, and remaining narrative limitations.

## Data and methodology

The spending and revenue source is the [U.S. Treasury Monthly Treasury Statement, Table 9](https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/). Annual values use September fiscal-year-to-date records. Negative offsets are retained. Debt held by the public comes from the Schedules of Federal Debt. Who holds the privately held portion comes from Treasury Bulletin ownership estimates for June 30, 2026. Those nine groups are not the whole of debt held by the public. The analysis uses nominal dollars and does not trace individual tax payments to spending. See the validation notes for coverage, reconciliation, and limitations.

## Acknowledgments

The visualizations use [D3.js](https://d3js.org/) and [d3-sankey](https://github.com/d3/d3-sankey), loaded from jsDelivr. The interface uses DM Sans and DM Serif Display from Google Fonts, with local system fallbacks. Data sources and contextual references are linked in the site's methodology and alongside the relevant visualizations.

The budget simulator was inspired by [Debt Fixer](https://www.crfb.org/debtfixer), an interactive tool from the Committee for a Responsible Federal Budget. Fiscal Flow uses its own simplified arithmetic based on FY2026 Treasury data.

We used Codex and Cursor to brainstorm storytelling ideas and generate portions of the site's code.
