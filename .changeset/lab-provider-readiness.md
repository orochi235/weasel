---
'@weasel-js/labkit': patch
---

Persistence and singleton providers wait for each new storage read and keep loaded children mounted when storage becomes read-only.

<!-- entry: fix -->
