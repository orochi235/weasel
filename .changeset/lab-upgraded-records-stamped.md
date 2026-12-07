---
'@weasel-js/labkit': patch
---

Opening a lab stored by an older labkit writes it back at the current version, so a tab still on the older labkit sees the newer version and stops saving over it.

<!-- entry: fix -->
