---
'@weasel-js/prefs': patch
---

The schema editor's exported literal keeps `default: undefined` on a clearable enum, an alias, and an action, so it type-checks as a `PrefGroup`.

<!-- entry: fix -->
