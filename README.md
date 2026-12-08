# FiscalFlow: The Secret Life of a Dollar

Fiscal Flow is an interactive guide to the U.S. federal budget for readers with no prior budget knowledge. Trillion-dollar totals can be hard to interpret, so the story asks a familiar question: for every $100 the government collects, how much does it spend?

Using U.S. Treasury data from FY2016–FY2026, readers compare revenue sources and spending categories, see how the deficit changed, and explore fiscal years of their choice. A budget simulator lets them adjust receipts and spending and see which choices widen or narrow the gap. The simulator illustrates hypothetical arithmetic trade-offs; it is not a forecast or a policy recommendation.

**Team:** Faith Nchang and Dillon Monkam

## Run locally

From the repository root, run `python -m http.server 8000`, then open `http://localhost:8000/`. Any static HTTP server works. Asset paths are relative for GitHub Pages; no build step or backend is required. The page remains navigable without JavaScript, but its visualizations require JavaScript and an internet connection for D3.

## Structure

```text
fiscal-flow/
├── index.html              # Story content and visualization containers
├── css/
│   ├── style.css           # Shared design, chapters, and responsive styles
│   ├── budget.css          # Budget simulator styles
│   └── explorer.css        # Data explorer styles
├── js/
│   ├── script.js           # Initializes chapters and scroll reveals
│   ├── revenue.js          # Revenue sources and year selection
│   ├── prediction.js       # Spending prediction and reveal
│   ├── prediction-state.js # In-memory predictions shared with later chapters
│   ├── spending-data.js    # Spending data preparation and validation
│   ├── spending-bars.js    # Earlier spending chart retained for reuse
│   ├── flow.js             # Guided Sankey visualization
│   ├── sankey-data.js      # Funding bridge and accounting adjustments
│   ├── deficit.js          # FY2026 deficit and per-$100 story
│   ├── deficit-history.js  # Historical deficit calculations
│   ├── debt.js             # Treasury security ownership visualization
│   ├── history.js          # Revenue and spending over time
│   ├── narrative-insights.js # Data-derived narrative annotations
│   ├── budget-simulator.js # Budget controls and results display
│   ├── budget-model.js     # Budget accounting and scenario calculations
│   ├── budget-results.js   # Simulator result descriptions
│   ├── explorer.js         # Independent data exploration interface
│   ├── explore-data.js     # Explorer data preparation and selections
│   └── explorer-layout.js  # Explorer chart-label positioning
├── data/
│   ├── MTS_fiscal_data.csv # Treasury receipts and net outlays snapshot
│   ├── SFD_SchedFedDebtMo_20161201_20261130.csv # Federal debt snapshot
│   └── TB_OFS2EstimatedOwnershipUSTreasurySecurities_20220101_20261231.csv
│                           # Treasury securities ownership snapshot
├── scripts/
│   ├── validate-data.js    # Dataset structure and reconciliation checks
│   ├── EDA.js              # Exploratory data analysis
│   ├── test-sankey.mjs     # Funding bridge checks
│   ├── test-gap.mjs        # Deficit calculation checks
│   ├── test-narrative.mjs  # Narrative annotation checks
│   ├── test-budget.mjs     # Simulator accounting and scenario checks
│   └── test-explorer.mjs   # Explorer data and layout checks
├── docs/
│   ├── FISCALFLOW_SPEC.md  # Project goals and requirements
│   ├── DATA_VALIDATION.md  # Data coverage and validation notes
│   ├── EDA.md              # Exploratory findings
│   └── NARRATIVE_DESIGN.md # Story and visualization design choices
└── README.md               # Project overview and running instructions
```

Run the validation and test scripts with Node, for example `node scripts/validate-data.js` or `node scripts/test-sankey.mjs`.

## Data and methodology

The spending and revenue source is the [U.S. Treasury Monthly Treasury Statement, Table 9](https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/). Annual values use September fiscal-year-to-date records. Negative offsets are retained. Debt held by the public comes from the Schedules of Federal Debt. Who holds the privately held portion comes from Treasury Bulletin ownership estimates for June 30, 2026. Those nine groups are not the whole of debt held by the public. The analysis uses nominal dollars and does not trace individual tax payments to spending. See the validation notes for coverage, reconciliation, and limitations.

## Acknowledgments

The visualizations use [D3.js](https://d3js.org/) and [d3-sankey](https://github.com/d3/d3-sankey), loaded from jsDelivr. The interface uses DM Sans and DM Serif Display from Google Fonts, with local system fallbacks. Data sources and contextual references are linked in the site's methodology and alongside the relevant visualizations.

The budget simulator was inspired by [Debt Fixer](https://www.crfb.org/debtfixer), an interactive tool from the Committee for a Responsible Federal Budget. Fiscal Flow uses its own simplified arithmetic based on FY2026 Treasury data.

We used Codex and Cursor to brainstorm storytelling ideas and generate portions of the site's code.
