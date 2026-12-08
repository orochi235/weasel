---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A prefs condition that contains itself is malformed: `checkPrefConditions` reports it and resolving the schema leaves it alone, where both used to overflow the stack.

<!-- entry: fix -->
