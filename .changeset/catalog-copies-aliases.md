---
'@weasel-js/quantity': patch
---

`registerUnit` keeps the aliases and spoken names it was given, so changing those arrays afterward no longer leaves `unitSpellings` and `catalogUnit` disagreeing.

<!-- entry: fix -->
