---
'@weasel-js/renderer': patch
---

`renderIds` follows a group's composite operator from both sides: a group claims only where what it adds shows, and the parent's id is cleared wherever what the operator leaves of the parent falls below `minAlpha`, including where `copy`, `source-in` and their kin clear it past the group's own paint, and on wholly transparent pixels with a `minAlpha` of 0.

<!-- entry: fix -->
