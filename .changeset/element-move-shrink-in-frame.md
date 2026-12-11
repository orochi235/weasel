---
'@weasel-js/react': patch
---

`watchElementMove` reports a box that resizes without leaving its old bounds, such as a centered box shrinking, and keeps reporting the moves that follow.

<!-- entry: fix -->
