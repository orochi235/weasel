---
'@weasel-js/editing': patch
---

A resize whose snap session throws as it ends still drops its preview, settles its constraints, and fires the resize policy's `onRunEnd`.

<!-- entry: fix -->
