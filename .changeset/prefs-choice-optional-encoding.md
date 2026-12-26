---
'@weasel-js/prefs': patch
'@weasel-js/prefs-kernel': patch
'@weasel-js/prefs-schema': patch
---

`usePrefChoice`'s value type includes `null` for an enum leaf typed with an optional `encoding`, which may read no option.

An enum built with `pref.enum` and no `encoding` no longer says in its type that it may have one.

<!-- entry: fix -->
