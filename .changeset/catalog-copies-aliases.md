---
'@weasel-js/quantity': patch
---

`registerUnit` copies the aliases and spoken names it is given, so changing those arrays afterward changes nothing.

<!-- entry: fix -->
