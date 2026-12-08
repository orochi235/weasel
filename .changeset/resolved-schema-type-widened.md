---
'@weasel-js/prefs-schema': patch
---

`resolvePrefGroupConditions` and `applyPrefConditions` type their schema as a `PrefGroup` or a `PrefSection`, as given, rather than as the exact type passed in, which still promised the `from: 'group'` tests and paths the resolver rewrites.

<!-- entry: fix -->
