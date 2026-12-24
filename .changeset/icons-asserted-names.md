---
"@weasel-js/icons-plugin": patch
---

An `icon()` call is rewritten through a type assertion on its name or its callee, as in `icon('undo' as const)`.

<!-- entry: fix -->
