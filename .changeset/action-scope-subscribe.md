---
"@weasel-js/routing": minor
---

`ActionScope` (from `actionScopeOf`) gains `subscribe(listener)`, which hears that what `depsOf` answers may have changed: the active scope's dep registry said so, or another scope turned active.

<!-- entry: api -->
