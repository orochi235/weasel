---
'@weasel-js/ui': patch
---

`TokenPanel` redraws only the row, swatch family, or scale an edited token is in, even when the consumer rebuilds its entries and scales

Keep `onChange`, `onScaleChange`, `onInput`, `onScaleInput`, and `onCancel` stable to get this: every group redraws when one of them changes.

<!-- entry: perf -->
