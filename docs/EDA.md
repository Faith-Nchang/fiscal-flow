# FiscalFlow exploratory data analysis

Generated with `node scripts/EDA.js` from the local Treasury Table 9 CSV. Run `node scripts/validate-data.js` first. Amounts are nominal US dollars; FY values use September current FYTD. Changes compare FY2016 with FY2026 unless noted. Figures are rounded for display, so displayed values may not sum exactly. FY2015 has a valid annual snapshot but incomplete monthly coverage.

## Annual totals

| Fiscal year | Receipts ($tn) | Net outlays ($tn) | Deficit ($tn) | Outlays per $100 receipts | Gap / net outlays |
| --- | --- | --- | --- | --- | --- |
| 2015 | 3.249 | 3.688 | 0.439 | 113.51 | 11.9% |
| 2016 | 3.267 | 3.854 | 0.587 | 117.98 | 15.2% |
| 2017 | 3.315 | 3.981 | 0.666 | 120.08 | 16.7% |
| 2018 | 3.329 | 4.108 | 0.779 | 123.40 | 19.0% |
| 2019 | 3.462 | 4.447 | 0.984 | 128.43 | 22.1% |
| 2020 | 3.420 | 6.552 | 3.132 | 191.58 | 47.8% |
| 2021 | 4.046 | 6.818 | 2.772 | 168.52 | 40.7% |
| 2022 | 4.896 | 6.272 | 1.375 | 128.09 | 21.9% |
| 2023 | 4.439 | 6.134 | 1.695 | 138.19 | 27.6% |
| 2024 | 4.919 | 6.752 | 1.833 | 137.26 | 27.1% |
| 2025 | 5.235 | 7.010 | 1.775 | 133.92 | 25.3% |
| 2026 | 5.403 | 7.396 | 1.992 | 136.87 | 26.9% |

Receipts increased 65.4% and net outlays increased 91.9% from FY2016 to FY2026. Every annual observation in this file is a deficit. The largest nominal deficit in the available annual snapshots is FY2020 ($3.132 trillion). These are descriptive comparisons, not inflation-adjusted or causal claims.

## Revenue details

Shares use total receipts as the denominator. The social insurance header is excluded; its three child rows appear separately. Combined, those three rows are $1811.8 billion, or 33.5% of FY2026 receipts.

| Category | FY2026 ($bn) | FY2026 share | FY2016–FY2026 change ($bn) | Change in share (pp) |
| --- | --- | --- | --- | --- |
| Individual Income Taxes | 2845.5 | 52.7% | 1299.5 | 5.3 |
| Employment and General Retirement | 1754.3 | 32.5% | 692.0 | -0.1 |
| Corporation Income Taxes | 381.4 | 7.1% | 81.8 | -2.1 |
| Customs Duties | 173.2 | 3.2% | 138.4 | 2.1 |
| Excise Taxes | 106.0 | 2.0% | 10.9 | -0.9 |
| Unemployment Insurance | 49.1 | 0.9% | 0.2 | -0.6 |
| Miscellaneous Receipts | 46.7 | 0.9% | -108.1 | -3.9 |
| Estate and Gift Taxes | 38.7 | 0.7% | 17.4 | 0.1 |
| Other Retirement | 8.4 | 0.2% | 4.5 | 0.0 |

## Spending details

Shares use **net** outlays as the denominator. Negative entries are offsets: positive shares can sum to more than 100%, and these signed amounts must not be shown as negative areas or widths. Treasury functions are broad accounting categories.

| Category | FY2026 ($bn) | FY2026 share | FY2016–FY2026 change ($bn) | Change in share (pp) |
| --- | --- | --- | --- | --- |
| Social Security | 1667.1 | 22.5% | 751.0 | -1.2 |
| Medicare | 1072.6 | 14.5% | 478.1 | -0.9 |
| Net Interest | 1051.8 | 14.2% | 811.0 | 8.0 |
| Health | 1025.6 | 13.9% | 514.3 | 0.6 |
| National Defense | 965.2 | 13.1% | 369.9 | -2.4 |
| Income Security | 694.2 | 9.4% | 179.6 | -4.0 |
| Veterans Benefits and Services | 416.2 | 5.6% | 241.7 | 1.1 |
| Transportation | 142.9 | 1.9% | 49.9 | -0.5 |
| Administration of Justice | 109.9 | 1.5% | 52.8 | 0.0 |
| Education, Training, Employment, and Social Services | 107.6 | 1.5% | -0.5 | -1.3 |
| Community and Regional Development | 62.4 | 0.8% | 41.4 | 0.3 |
| Natural Resources and Environment | 57.1 | 0.8% | 19.3 | -0.2 |
| Agriculture | 52.6 | 0.7% | 32.4 | 0.2 |
| International Affairs | 48.0 | 0.6% | 2.7 | -0.5 |
| General Science, Space, and Technology | 39.9 | 0.5% | 9.6 | -0.2 |
| General Government | 32.3 | 0.4% | 13.7 | -0.0 |
| Energy | 21.0 | 0.3% | 17.2 | 0.2 |
| Commerce and Housing Credit | -15.5 | -0.2% | 17.3 | 0.6 |
| Undistributed Offsetting Receipts | -155.0 | -2.1% | -59.8 | 0.4 |

## Candidate annotations and narrative

1. **Start with sources:** In FY2026, individual income taxes supplied 52.7% of receipts. The three social insurance and retirement receipt categories together supplied 33.5%. This supports a progressive reveal of the two largest sources.
2. **Ask before revealing spending:** Social Security was the largest FY2026 spending function at $1.667 trillion, 22.5% of net outlays. Show all functions with signed bars and label offsets.
3. **Reveal the gap:** FY2026 receipts were $5.403 trillion and net outlays were $7.396 trillion, a $1.992 trillion deficit. For every $100 collected, the government spent $136.87. The gap equals 26.9% of net outlays. These are aggregate ratios, not earmarked taxpayer dollars.
4. **Put the twist in context:** FY2020 had the largest nominal annual deficit in FY2015–FY2026 at $3.132 trillion. A time chart can show that FY2026 was not the period's maximum without asserting why the earlier gap widened.
5. **End with a challenge:** Give readers a clearly hypothetical, static calculator that changes selected category amounts and recomputes the gap. Include baseline, reset, and a note that it omits behavioral, economic and legal effects.

## Interpretation limits

FY2016–FY2026 nominal dollar changes mix price-level and population changes with other factors. This dataset alone cannot explain causes, indicate the effect of a policy, or identify the ultimate beneficiaries of each dollar. Revenue and spending categories are not earmarked flows. Fiscal years run October–September. For monthly analysis, use current-month values; do not sum FYTD values. See [data validation](DATA_VALIDATION.md) for the reconciliation and coverage checks.
