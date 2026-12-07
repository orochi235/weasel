---
'@weasel-js/core': patch
---

A drag whose view unmounts mid-gesture sends the rest of its input, its release included, to the root view rather than to whatever view lies under the pointer.

<!-- entry: fix behavior -->
