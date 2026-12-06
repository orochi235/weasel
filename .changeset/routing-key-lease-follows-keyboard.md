---
'@weasel-js/routing': patch
---

A dispatcher with `keyboard: false` no longer keeps its scope in the key order, so the keys go back to another scope once the last canvas listening for keys on it unmounts or turns its keyboard off.

<!-- entry: fix -->
