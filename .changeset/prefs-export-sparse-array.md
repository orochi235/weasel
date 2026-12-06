---
'@weasel-js/prefs': patch
---

The schema editor's exported literal keeps an array's holes, the trailing ones included, so it reads back at the same length.

<!-- entry: fix -->
