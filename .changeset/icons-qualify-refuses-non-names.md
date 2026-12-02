---
'@weasel-js/icons': patch
---

A package's `icon()` and `qualify` throw a `TypeError` on a name that cannot make a qualified ref, such as `'a b'`.

<!-- entry: fix behavior -->
