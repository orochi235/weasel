---
'@weasel-js/clock': patch
---

`createClock` refuses a `start: 'end'` clock whose run never ends when reopening a saved position too.

<!-- entry: fix -->
