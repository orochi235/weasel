---
'@weasel-js/core': patch
---

An edit pass's op that writes outside the scene is undone with the edit it joined, and taken back when a later pass refuses that edit.

<!-- entry: fix -->
