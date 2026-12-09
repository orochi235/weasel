---
'@weasel-js/core': patch
---

Undo leaves a node in place when an untracked edit has since made another node depend on it, as redoing its removal already did, rather than taking it out from under that node.

<!-- entry: fix -->
