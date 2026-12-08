# FiscalFlow 

## Goal
Create an interactive narrative titled The Secret Life of a Dollar, explaining US federal revenue, spending, deficits and historical change. Avoid a generic dashboard.

## Dataset
US Treasury Monthly Treasury Statement Table 9.
https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/summary-of-receipts-by-source-and-outlays-by-function-of-the-u-s-government/
Raw file: MTS_RcptSrcOutlyFcn_20150331_20261031.csv.
Previously inspected: 4,620 rows, 21 columns, 140 months, 33 records/month, March 2015–October 2026. Annual scope FY2016–FY2026.
Use September fiscal-year-to-date values for annual totals and current-month values for monthly analysis. Never sum FYTD records. Validate sequence codes (1.* receipts, 2.* outlays; totals 1.8 and 2.20). Exclude structural headers and prevent double counting. Preserve negative offsets. Verify units (CSV appears to be USD). Classification IDs change between publications. Reconcile components against reported totals.
Deficit = net outlays minus receipts. Spending per $100 received = 100 * outlays / receipts.

## Visualization questions and analytical tasks
### Revenue
| ID | Question | Task |
|---|---|---|
| R1 | How much revenue is collected annually? | Retrieve value |
| R2 | What are the revenue sources? | Identify categories |
| R3 | Which source contributes most? | Find maximum |
| R4 | What share comes from individual income taxes? | Determine proportion |
| R5 | How do individual and corporate taxes compare? | Compare values |
| R6 | How has revenue composition changed? | Identify trends |
| R7 | Which months generate most revenue? | Identify seasonality |
| R8 | Which sources grew or declined most? | Compare changes |

### Spending
| ID | Question | Task |
|---|---|---|
| S1 | How much is spent annually? | Retrieve value |
| S2 | What are the major spending functions? | Identify categories |
| S3 | Which functions receive most and least? | Find extrema |
| S4 | How is every $100 of net spending allocated? | Determine proportions |
| S5 | How do defense, health, education and Social Security compare? | Compare values |
| S6 | How much is spent on net interest? | Retrieve value |
| S7 | How have spending priorities changed? | Identify trends |
| S8 | Which functions experienced greatest growth? | Compare changes |
| S9 | How have spending ranks changed? | Identify ranking changes |

### Deficit
| ID | Question | Task |
|---|---|---|
| D1 | Does spending exceed receipts? | Compare values |
| D2 | How large is the annual deficit? | Derive value |
| D3 | How much is spent per $100 collected? | Determine ratio |
| D4 | What share of spending is not covered by receipts? | Determine proportion |
| D5 | Which year had the largest deficit? | Find maximum |
| D6 | Was there a surplus in the selected period? | Identify conditions |
| D7 | How has the deficit changed? | Identify trends |
| D8 | When did receipts and outlays diverge most? | Identify anomalies |

### Historical exploration
| ID | Question | Task |
|---|---|---|
| H1 | How have receipts and outlays evolved? | Identify trends |
| H2 | How does FY2016 compare with FY2026? | Compare values |
| H3 | Which categories experienced unusual spikes? | Find anomalies |
| H4 | Have spending priorities remained consistent? | Identify patterns |
| H5 | How has interest changed relative to other functions? | Compare trends |
| H6 | Which categories fluctuate most? | Characterize variation |
| H7 | How do monthly and annual patterns differ? | Explore temporal patterns |

### Budget simulation
| ID | Question | Task |
|---|---|---|
| B1 | What happens if defense spending decreases? | Explore scenarios |
| B2 | What happens if individual or corporate tax receipts increase? | Explore scenarios |
| B3 | Can changing one category balance the budget? | Test constraints |
| B4 | How much must receipts increase to close the gap? | Derive value |
| B5 | How much must spending decrease to close the gap? | Derive value |
| B6 | Which combinations balance the budget? | Explore alternatives |
| B7 | Which adjustments have greatest mathematical impact? | Compare outcomes |

## Narrative
Martini glass structure: author-driven scrollytelling, then reader-driven exploration. Four acts: introduction, development, twist, conclusion. Freytag-inspired pacing. Use purposeful text, color, enclosure, connector, indicator, glyph and geometric annotations.
1. Hook: You earned it. You paid it. Where did it go? Optional original data-driven motion graphics.
2. Reveal revenue sources progressively.
3. Ask readers to predict the largest spending function; reveal data.
4. Follow money through animated funding and spending flows.
5. Twist: reveal the FY2026 deficit and spending per $100 collected.
6. Explore historical changes and annotate verified findings.
7. Interactive budget challenge and independent exploration.

## Candidate visualizations
| View | Design and interaction | Tasks |
|---|---|---|
| V1 Flow | Sankey, proportional bands, category focus, tooltips, year selection | R2–R5, S2–S5, D1 |
| V2 Every $100 | Unit chart or proportional bars, progressive reveal | R4, S4, D3, D4 |
| V3 Spending | Ranked signed bars or positive-outlay treemap with separate offsets | S2–S6 |
| V4 Deficit gap | Annotated line/area chart, year scrubber | D1–D8, H1–H3 |
| V5 Priorities | Bump chart, category highlighting | S7–S9, H4–H5 |
| V6 Composition | Stacked area or normalized bars with proper signed values | R6, R8, S7–S8, H4–H6 |
| V7 Seasonality | Month/year signed heatmap with details | R7, H3, H6–H7 |
| V8 Challenge | Revenue/spending sliders, live deficit, reset | B1–B7 |

Prioritize V1, V2, V4, V8 and prediction interaction. Other tasks and views are optional, not mandatory. Sankey and treemap cannot encode negative widths or areas; account for offsets separately and reconcile totals. Do not imply specific taxpayers' dollars are earmarked. Simulation is hypothetical static arithmetic, not a forecast; disclose assumptions.

## Implementation and acceptance criteria
- Static HTML/CSS/JS, D3 and optional Scrollama. No backend.
- Separate preprocessing, shared state, chart modules, narrative controller and simulation.
- Responsive, accessible controls, keyboard/touch, reduced motion, consistent colors, units, legends and labels.
- Handle missing data, resizing, invalid inputs and errors; avoid repeated event handlers.
- Preserve original CSV and derive all financial figures from it. No fabricated data or unsupported causal claims.
- Validate totals, shares and deficit formulas with automated checks.
- Deploy to GitHub Pages with relative asset paths and test refresh.
- README documents data, methodology, architecture, running instructions and acknowledgments.
- Cite data and visualization inspirations directly on site.
- Submission PDF: title, team members/group number, problem, dataset source/schema/size/transformations/sample records, demo and repo URLs.

## Rubric
https://zcliu.github.io/teaching/CMSC471/assignments/A3.html
Scope 30, dataset 20, visual encoding 45, interaction 35, polish 25, code quality 25; creativity bonus up to 18. Original implementation and real data required.

## Status
The guided story, budget simulator, and data explorer are implemented. Data validation, exploratory analysis, and automated calculation checks are available in `scripts/`. The README documents how to run the site. Verify the final deployment and its interactions on GitHub Pages before submission; the separate submission PDF is still to be prepared.
