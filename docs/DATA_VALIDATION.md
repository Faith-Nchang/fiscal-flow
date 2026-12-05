# Treasury Table 9 validation

Validated the local `data/MTS_fiscal_data.csv` with `node scripts/validate-data.js`. The original file is unchanged. This is a validation of this snapshot, not a guarantee about future downloads. An optional CSV path can be supplied as the first argument.

## Coverage and structure

- 4,620 records, 21 columns, 140 consecutive month-end dates from March 2015 through October 2026; 33 records per month.
- Twelve September FYTD snapshots provide annual totals for FY2015–FY2026. FY2015 is a valid full-year FYTD snapshot, but its monthly time series is incomplete because October 2014–February 2015 are missing. FY2016–FY2026 have complete monthly coverage. October 2026 is the first month of FY2027, not FY2026.
- Each month has the same 33 sequence codes and expected detail, total, and structural row types. The three structural rows (`1`, `1.3`, `2`) have null amounts. `1.8` and `2.20` are totals; don't add them to their components. The three `1.3.*` detail rows make up social insurance and retirement receipts; `1.3` is a header, not a subtotal.
- Across all 140 months, detail rows exactly reconcile to the receipt and outlay totals for current month, current FYTD, and prior FYTD, using decimal arithmetic. The script allows a five-cent tolerance for future rounding, but the maximum difference here was zero.

## Units and calculations

The raw amounts are **US dollars**, with cents: FY2026 receipts in the CSV are 5,403,326,758,960.81, consistent in scale with [Treasury's reported $5.40 trillion](https://fiscaldata.treasury.gov/americas-finance-guide/national-deficit/). Treasury's general MTS introduction says values are in millions, so take care to distinguish the raw CSV values from published reports or displays expressed in millions. This cross-check establishes the raw-file scale; it does not independently verify every amount.

For annual values use the September current FYTD field; for monthly values use the current-month field. Do not sum FYTD observations. Deficit = outlays − receipts; spending per $100 of receipts = 100 × outlays / receipts. FY2026 in this snapshot: receipts $5.4033 trillion; net outlays $7.3958 trillion; deficit $1.9925 trillion; $136.87 spent per $100 received. Values are nominal, not inflation-adjusted.

Negative detail values are real signed entries, not missing data. In current-month values, code `2.19` (undistributed offsetting receipts) is negative in all 140 months; several other spending and receipt codes also have negative months. Positive-only visual encodings need a separately labeled signed-offset treatment and reconciliation to net totals. Negative components can make positive shares add to more than 100% of a net total.

Use sequence codes and descriptions rather than assuming classification IDs are stable across publications. The script verifies the code set and row types for this snapshot; it does not establish semantic stability across all future publications. Verify labels and mappings when refreshing data.

## Limits

The script checks month continuity, fiscal year, table number, code uniqueness and presence, types, numeric fields, and reconciliation. It does not independently verify all category definitions or each Treasury source value, validate prior-year values against historical snapshots, or establish causes for changes. Classification IDs and labels should be reviewed when updating the source.
