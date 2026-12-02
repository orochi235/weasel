---
'@weasel-js/icons': patch
---

An overridden icon's registry entry reports its namespace's owner, as `owner()` does, rather than the override's source; an override in a namespace no table claims still reports its source.

<!-- entry: fix -->
