---
'@weasel-js/symmetry': patch
---

Each spec `symmetrySpecOf` reads and each group `symmetryGroupSpec` builds has an extent of its own, so editing one no longer changes the default for every group. `DEFAULT_SYMMETRY` is frozen.

<!-- entry: fix -->
