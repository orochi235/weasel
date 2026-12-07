---
'@weasel-js/prefs-schema': patch
---

A short decimal typed into a unit field with a large offset is stored as the exact decimal it converts to, where the offset canceling most of the value used to leave binary error behind.

<!-- entry: fix -->
