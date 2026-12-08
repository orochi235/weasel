---
'@weasel-js/prefs': patch
---

Moving a section whose fields have integer keys, where one of them must take a new key, keeps every condition reading the field it named rather than its neighbor.

<!-- entry: fix -->
