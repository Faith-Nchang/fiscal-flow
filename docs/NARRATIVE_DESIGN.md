# Narrative visualization notes

The guided chapters move from sources of receipts, to predictions about spending, to the aggregate funding bridge and deficit, and then to debt and historical context. The reader-driven end offers a budget simulator and independent exploration.

| View | Question and focal evidence | Narrative and interaction choices |
| --- | --- | --- |
| Revenue | Which source contributes the most in the selected year? | A data-derived annotation names the largest source and its share. The scrolling narrative highlights individual income taxes in the first step; selection, keyboard focus and tooltips provide details. The year control supports comparisons. |
| Prediction and spending | How do expectations about the largest function and the allocation of $100 compare with net outlays? | One question at a time, followed by data-derived comparisons; readers can skip or restart. |
| Follow the Money | How do receipts and net outlays relate? | Four scroll-linked steps reveal receipt sources, an aggregate pool, spending destinations, and finally the gap and accounting adjustments. The positive-width accounting bridge reconciles, but does not trace specific sources to programs; negative spending adjustments are not presented as cash or borrowing. Explicit step buttons and selectable nodes provide an alternative to scrolling. |
| Deficit | How much did the government spend for every $100 collected in FY2026? | A unit view reveals the amount beyond receipts, then shared-scale bars show the corresponding national totals. The story recalls the reader's prediction when one was made. |
| Debt | Who holds privately held Treasury securities? | A guided view focuses on lender groups using June 2026 ownership estimates, while distinguishing privately held securities from all debt held by the public. |
| History | How did the gap and spending shares change? | Scrolling switches between views. A shaded region and connector identify the largest annual deficit. Rings, a connector and a direct label show changes in a selected spending layer's share. |
| Budget simulator | How do hypothetical choices change the balance? | Adjustable receipts and spending update the balance and show the largest contributions to widening or closing the gap. The model is illustrative arithmetic. |
| Explorer | How do categories and budget balances compare across years? | Readers select measures and fiscal years, inspect details, and access a data table. |

Annotations are calculated from September FYTD records in the local Treasury snapshot. Values are nominal; changes do not establish causes. The views already use prediction, step selection, details on demand and year playback; decorative animation is avoided. `prefers-reduced-motion` is respected by the existing transitions. The local CSV checks and `node scripts/test-narrative.mjs` verify the figures used by the new historical annotations.
