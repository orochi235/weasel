---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A typed prefs store accepts the path of a leaf or group under a numeric key, such as `get('1')` for `pref.group('Levels', { 1: pref.number('Level 1', 5) })`.

<!-- entry: fix -->
