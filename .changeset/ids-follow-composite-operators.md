---
'@weasel-js/renderer': patch
---

`renderIds` follows a group's composite operator, reading both the group's alpha and the parent's.

A group claims only where what it adds shows, and the parent's id is cleared wherever what the operator leaves of the parent falls below `minAlpha`: past the group's own paint for `copy`, `source-in` and their kin, and on wholly transparent pixels with a `minAlpha` of 0.

<!-- entry: fix -->
