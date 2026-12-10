# apps.site_2 single-pass review

Reviewed the fifteen files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo index, date formatting, site startup, styles, and icon assets | 1 |

## SITE2-01 · P3 · Future modification dates are displayed as “today”

The relative formatter at `apps/site/isoDay.ts:19` returns “today” for every day difference below one, including negative values. If a demo's Git timestamp is ahead of the reader's clock, the demo header says “last modified today” while the Demo updates table displays the actual future UTC date. The discrepancy follows from the two formatters and does not depend on the date being only a few hours ahead.

Static review only. Stopped after one pass.
