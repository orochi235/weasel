---
'@weasel-js/font': patch
---

A damaged `.ttc` whose members share or overlap one large table directory is read in time proportional to its size, and refused when its directories list more records than the file holds, rather than hanging the outline load.

<!-- entry: fix -->
