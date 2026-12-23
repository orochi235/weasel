---
'@weasel-js/geom': patch
---

`mergeRegion` keeps a curved region however thin, telling which side of each piece is filled against the exact curves rather than flattened ones.

Only features within its join distance, a thousandth of `tolerance`, may now merge.

<!-- entry: fix -->
