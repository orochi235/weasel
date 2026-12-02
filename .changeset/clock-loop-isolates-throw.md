---
'@weasel-js/clock': patch
---

A clock whose sync throws no longer stops `useClockLoop` for every other clock in the registry; the others keep running and the error is rethrown after them.

<!-- entry: fix -->
