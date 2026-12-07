---
'@weasel-js/prefs-schema': patch
---

`resolvePrefUnit` keeps the methods of a unit written as a class. They are called on the instance, so a number field over one converts and formats rather than throwing.

<!-- entry: fix -->
