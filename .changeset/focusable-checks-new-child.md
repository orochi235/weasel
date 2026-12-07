---
'@weasel-js/ui': patch
---

`Focusable`'s development check runs again when its child is replaced, so a new child that drops the ref or has no interactive role is reported.

<!-- entry: fix -->
