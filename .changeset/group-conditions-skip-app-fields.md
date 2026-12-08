---
'@weasel-js/prefs-schema': patch
---

`resolvePrefGroupConditions` leaves an app-defined leaf's own `variants`, `children`, `members`, and `item` as the app wrote them, walking only the fields a leaf's kind gives schema meaning.

<!-- entry: fix -->
