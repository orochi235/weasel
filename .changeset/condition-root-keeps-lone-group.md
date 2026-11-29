---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

A lone group at `PrefConditionEditor`'s root stays nested: `rootCondition` writes it as `{ all: [group] }`, not as the root.

<!-- entry: fix -->
