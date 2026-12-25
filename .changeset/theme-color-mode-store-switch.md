---
'@weasel-js/theme': patch
---

`useColorModePreference` keeps a choice its store refused when given a new adapter each render, and rereads a store switched back to.

<!-- entry: fix -->
