---
"@weasel-js/labkit": patch
---

Resolving a config schema with a key containing `.`, from `f.params`, `f.schema` or `f.group`, throws an error naming the key, since no control could reach its value.

<!-- entry: fix behavior -->
