---
'@weasel-js/icons': patch
---

`IconRegistry.override` throws a `TypeError` for a ref that is not a namespace and a name, as `add` does for a table's icons, rather than listing an icon that a saved value could not read back.

<!-- entry: fix -->
