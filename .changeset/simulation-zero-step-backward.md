---
'@weasel-js/simulation': patch
---

A simulation on a clock whose `step` is 0 or negative takes no step on a frame where the clock went back from where it last stood.

<!-- entry: fix -->
