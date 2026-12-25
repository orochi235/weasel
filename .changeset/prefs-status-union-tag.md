---
'@weasel-js/prefs-kernel': patch
---

A union's tag has a status of its own: it stays live where the union is enabled by its tag, and `applyPrefConditions` names it in `disabled` where it is disabled.

<!-- entry: fix -->
