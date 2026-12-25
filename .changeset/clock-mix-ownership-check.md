---
'@weasel-js/clock': patch
---

`createClock` throws for a `ClockSpec.mix` that makes its mix on a transport other than the one it is given, including a fresh one standing at 0.

<!-- entry: fix -->
