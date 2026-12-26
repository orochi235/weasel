---
'@weasel-js/prefs': patch
---

Clearing the last option of a pref whose closed scope only names its options stores nothing, so `isSet` is false.

<!-- entry: fix -->
