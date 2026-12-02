---
'@weasel-js/icons-plugin': patch
---

The icons plugin leaves an `icon()` call whose literal names no icon, such as `'a:b:c'`, as a call it warns of, rather than fail the build.

<!-- entry: fix behavior -->
