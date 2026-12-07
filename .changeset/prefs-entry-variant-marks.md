---
'@weasel-js/prefs-schema': patch
---

A field of a list's or a map's union item that only one variant disables, hides, or lights up is no longer marked for every entry by `applyPrefConditions`; `applyPrefEntryConditions` marks it for the entries that hold that variant, root conditions included.

<!-- entry: fix -->
