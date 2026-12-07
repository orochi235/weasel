---
'@weasel-js/routing': patch
---

Adjusting the last operation after its scope is handed a different history dismisses it, rather than undoing the old history's entry and running the action again against the new scene.

<!-- entry: fix -->
