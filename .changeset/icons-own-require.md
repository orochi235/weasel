---
"@weasel-js/icons-plugin": patch
---

A module's own `require` function is not taken for the CommonJS loader, so passing it an `icons.gen` path no longer warns.

<!-- entry: fix -->
