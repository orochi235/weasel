---
'@weasel-js/ui': patch
---

A `TokenField`'s open editor stays on its token when the host changes or refreshes the list around it

It closes only when its token is gone. An editor's setter called late writes into the list as it is then, and nothing once the field is held or the token locked.

<!-- entry: fix behavior -->
