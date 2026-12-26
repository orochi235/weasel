---
'@weasel-js/prefs': patch
---

Deselecting a scoped clearable pref bound with `usePrefChoice` leaves the control with no selection, where it used to jump to the shared or proposed value.

<!-- entry: fix -->
