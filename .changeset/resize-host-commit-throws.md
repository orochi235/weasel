---
'@weasel-js/editing': patch
---

A resize whose `createResizeAction({ commit })` callback throws is reported to the resize policy's `onRunEnd` as not committed.

<!-- entry: rank=-5 fix -->
