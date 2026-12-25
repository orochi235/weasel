---
'@weasel-js/clock': patch
---

Reversing a paused clock's rate is no change: subscribers are not told, the frame loop is not woken, and `clock.rate` reads 0, never `-0`.

<!-- entry: fix -->
