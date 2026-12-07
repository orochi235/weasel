---
'@weasel-js/ui': patch
---

A `TokenPanel` easing whose `cubic-bezier()` time coordinates fall outside 0 to 1 draws no curve, and `inferTokenType` calls it a string, as CSS rejects it. Overshooting outputs still draw.

<!-- entry: fix -->
