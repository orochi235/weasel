---
'@weasel-js/editor': patch
---

`readStored` lets go of an unreadable entry it holds in memory once its copy aside has landed, rather than keeping it until the next save of that key.

<!-- entry: fix -->
