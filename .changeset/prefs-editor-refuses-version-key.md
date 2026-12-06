---
'@weasel-js/prefs': patch
---

The schema editor refuses `$version` as a top-level key. The preferences runtime reserves it for its stored version record.

<!-- entry: fix -->
