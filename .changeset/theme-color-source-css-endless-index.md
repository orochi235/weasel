---
'@weasel-js/theme': patch
---

`colorSourceCss` with a negative or fractional index into an endless palette sequence answers `null` instead of never returning.

<!-- entry: fix -->
