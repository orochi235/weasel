---
'@weasel-js/editing': patch
---

`useSelection` seeds its `initial` selection into each scene once, so switching back to a scene whose selection was cleared leaves it cleared.

<!-- entry: fix -->
