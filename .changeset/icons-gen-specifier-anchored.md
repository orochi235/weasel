---
"@weasel-js/icons-plugin": major
---

Only a specifier whose last segment is `icons.gen` is read as an icons.gen module, so `icon()` from a file like `menu-icons.gen` stays the module's own call.

<!-- entry: fix -->
