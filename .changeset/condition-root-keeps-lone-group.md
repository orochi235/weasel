---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

A group added to an empty `PrefConditionEditor`, or left alone at its root, stays a nested group: `rootCondition` writes one group under `all` as `{ all: [group] }`.

<!-- entry: fix -->
