---
'@weasel-js/animator': patch
---

A target table that has run past 2^31 frames still adds up every animation moving one row, rather than showing only the last.

<!-- entry: rank=-5 fix -->
