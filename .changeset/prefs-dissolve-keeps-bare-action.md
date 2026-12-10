---
'@weasel-js/prefs': patch
---

Removing rows from an action catalog with `dissolve` keeps a row that fires a bare action id whose variants are registered, as `deadActionPaths` already counts it live.

<!-- entry: fix -->
