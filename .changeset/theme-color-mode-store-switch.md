---
'@weasel-js/theme': patch
---

`useColorModePreference` keeps a choice its store refused when the caller passes a new storage adapter each render, and rereads a store switched back to.

<!-- entry: fix -->
