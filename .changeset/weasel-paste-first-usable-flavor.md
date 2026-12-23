---
'@weasel-js/editing': patch
---

Pasting a weasel copy uses the first clipboard flavor that holds a usable copy, so an empty or corrupt flavor ahead of a good one no longer drops the paste.

<!-- entry: fix -->
