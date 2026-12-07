---
'@weasel-js/prefs-schema': patch
---

A field only one variant of a list's union item disables, hides, or lights up is marked per entry. `applyPrefConditions` leaves it to `applyPrefEntryConditions`, which marks it for the entries holding that variant, root conditions included.

<!-- entry: fix -->
