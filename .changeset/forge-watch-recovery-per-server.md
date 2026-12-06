---
'@weasel-js/forge': patch
---

`watchRecovery()` keeps its own recovery for each dev server it is given, so two live servers sharing one plugin array, or a restarting server and its replacement, each serve their own missed edits.

<!-- entry: fix -->
