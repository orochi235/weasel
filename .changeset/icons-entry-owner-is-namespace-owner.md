---
'@weasel-js/icons': patch
---

An overridden icon's registry entry reports its namespace's owner, as `owner()` does, not the override's source. An override in a namespace no table claims still reports its source.

<!-- entry: fix -->
