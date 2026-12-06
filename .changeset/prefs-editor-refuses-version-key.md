---
'@weasel-js/prefs': patch
---

The schema editor refuses `$version` as the key of a top-level preference or group, which the preferences runtime reserves for its stored version record.

<!-- entry: fix -->
