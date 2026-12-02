---
'@weasel-js/icons': patch
---

A package's `icon()` and `qualify` throw a `TypeError` on a name that cannot make a qualified ref, such as `':x'` or `'a b'`, rather than return one no icon lookup reads.

<!-- entry: fix behavior -->
