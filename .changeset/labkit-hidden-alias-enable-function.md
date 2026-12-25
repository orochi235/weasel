---
'@weasel-js/labkit': patch
---

An alias whose target is hidden no longer has its `enableIf` function asked, which could throw reading config only a shown target puts in place.

<!-- entry: fix -->
