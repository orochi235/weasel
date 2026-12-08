---
'@weasel-js/prefs-schema': patch
---

`PrefCondition` refuses an object mixing two forms, such as `{ path: 'ready', all: [] }`, which `isPrefCondition` already rejected at runtime. Code telling the forms apart with `'all' in condition` now reads `condition.all !== undefined`.

<!-- entry: fix -->
