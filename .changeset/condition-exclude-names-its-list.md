---
'@weasel-js/prefs-editor': patch
---

A `PrefConditionEditor` exclusion through another or a nested list's entry no longer hides a field of `entryOf`'s entry.

An excluded path leaves out a field of the entry only when it runs through `entryOf`'s own entry, as `phases.*.mode` does for the list at `phases`.

<!-- entry: fix -->
