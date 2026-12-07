---
'@weasel-js/prefs-schema': patch
---

`resolvePrefUnit` keeps the methods of a unit written as a class instance, called on that instance, so a number field over one converts and formats rather than throwing.

<!-- entry: fix -->
