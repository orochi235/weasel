---
"@weasel-js/core": patch
---

Scene snapshots copy enumerable symbol-keyed fields on plain node data, and development builds freeze the nested scene data under those keys.

<!-- entry: fix -->
