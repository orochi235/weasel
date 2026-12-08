---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

The first write to a setting newly split by a closed list changes only the option written: an option the list proposes a value for keeps reading the value stored before.

<!-- entry: fix -->
