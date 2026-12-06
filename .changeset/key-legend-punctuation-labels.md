---
'@weasel-js/gestures': patch
---

`keyLegendFromCode` takes a punctuation key's legend from `labels` by the key it sends, as it does a letter's: `labels: { '[': 'Ü' }` prints Ü on `BracketLeft`.

<!-- entry: fix -->
