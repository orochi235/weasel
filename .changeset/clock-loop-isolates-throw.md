---
'@weasel-js/clock': patch
---

A clock whose sync throws no longer stops `useClockLoop` for the other clocks in its registry.

The others keep running, and the error is rethrown after them.

<!-- entry: fix -->
