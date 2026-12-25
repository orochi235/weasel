---
'@weasel-js/clock': patch
---

`useClockLoop` does not advance a clock whose registration was released during an earlier clock's sync in the same frame.

<!-- entry: fix -->
