---
'@weasel-js/animator': patch
---

A nested timeline's `shown` target reads 0 while an enclosing timeline's window is closed, and keeps 0 when the timeline ends or is canceled there, as it does when its own window closes.

<!-- entry: fix -->
