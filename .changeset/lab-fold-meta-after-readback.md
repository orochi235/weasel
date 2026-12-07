---
'@weasel-js/labkit': patch
---

Folding a lab stored by an older labkit marks it moved only once every trial has read back, so a trial storage silently dropped is folded again on the next open rather than lost.

<!-- entry: fix -->
