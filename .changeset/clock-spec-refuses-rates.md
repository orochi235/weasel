---
'@weasel-js/clock': patch
---

A `ClockSpec` carrying the 1.x `rates` fails to typecheck, including a spec returned from a function, where it was silently dropped.

Rename it `speeds`.

<!-- entry: fix -->
