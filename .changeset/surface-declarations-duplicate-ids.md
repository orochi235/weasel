---
'@weasel-js/core': patch
---

Two contributions declaring a view or marker with one id no longer share a React key, so the second takes over cleanly when the first goes away.

<!-- entry: fix -->
