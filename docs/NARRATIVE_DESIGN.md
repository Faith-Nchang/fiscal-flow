# Narrative visualization notes

The guided chapters move from sources of receipts, to a prediction about spending, to the gap between receipts and outlays, and then to debt and historical context. The budget challenge and independent exploration remain placeholders; the reader-driven end of the planned Martini-glass structure is not yet implemented.

| View | Question and focal evidence | Narrative and interaction choices |
| --- | --- | --- |
| Revenue | Which source contributes the most in the selected year? | A data-derived annotation names the largest source and its share. The scrolling narrative highlights individual income taxes in the first step; selection, keyboard focus and tooltips provide details. The year control supports comparisons. |
| Prediction and spending | How do expectations about the largest function and the allocation of $100 compare with net outlays? | One question at a time, followed by data-derived comparisons; readers can skip or restart. |
| Follow the Money | How do receipts and net outlays relate? | Four scroll-linked steps reveal receipt sources, an aggregate pool, spending destinations, and finally the gap and accounting adjustments. The positive-width accounting bridge reconciles, but does not trace specific sources to programs; negative spending adjustments are not presented as cash or borrowing. Explicit step buttons and selectable nodes provide an alternative to scrolling. |
| Deficit | How far apart are receipts and outlays, and when is the gap widest? | The band connects the lines; a ring and leader line identify the maximum annual gap in the selected FY2016–FY2026 range. A separate $100 ruler calls back to the reader's FY2026 prediction only when FY2026 is selected. |
| Debt | How do annual deficits compare with changes in debt held by the public? | Paired bars and direct labels highlight two observed comparisons; the caption avoids attributing the differences to a cause. These are distinct measures. |
| History | How did the gap and spending shares change? | Scrolling or explicit buttons switch between views. A shaded region and connector identify the largest annual deficit. Rings, a connector and a direct label show the change in net interest's share between the endpoints. Equivalent values appear in the caption and accessible table. |

Annotations are calculated from September FYTD records in the local Treasury snapshot. Values are nominal; changes do not establish causes. The views already use prediction, step selection, details on demand and year playback; decorative animation is avoided. `prefers-reduced-motion` is respected by the existing transitions. The local CSV checks and `node scripts/test-narrative.mjs` verify the figures used by the new historical annotations.
