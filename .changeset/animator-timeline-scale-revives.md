---
'@weasel-js/animator': patch
---

`setTimeScale` and `resume` on a finished timeline turned back toward the end it stands away from play it again: `setTimeScale(-1)` at its end plays it backward with no seek needed.

<!-- entry: fix -->
