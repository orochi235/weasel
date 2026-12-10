---
'@weasel-js/labkit': patch
---

A `HeldClock` at a pass boundary shows the end of the pass it closes even when the pass length is not a whole number of ms, such as `1000 / 60`.

<!-- entry: fix -->
