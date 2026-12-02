---
'@weasel-js/clock': patch
---

A playing clock skipped while its target element was out of view runs again when that element is replaced by one in view, even if `useClockLoop` had gone to sleep.

<!-- entry: fix -->
