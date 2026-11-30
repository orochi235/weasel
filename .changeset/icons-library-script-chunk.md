---
'@weasel-js/icons-plugin': patch
---

A library's CommonJS or UMD chunk holding code valid only outside an ES module no longer fails the `@icon` check. Such code includes `await` used as a variable name.

<!-- entry: fix -->
