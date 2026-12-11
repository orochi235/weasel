---
'@weasel-js/stroke': patch
'@weasel-js/paint': patch
---

A stroke whose `nib` has a NaN `ratio` draws a round nib, and one whose `angle` is not finite reads it as 0, rather than drawing nothing.

<!-- entry: fix visual -->
