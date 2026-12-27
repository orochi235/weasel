---
'@weasel-js/core': minor
---

A layout or arrival handler that would move a locked node refuses the edit with `SceneArrivalRefused`, whose `locked` names it.

`scene.applyBatch` answers `false` and changes nothing, where it threw a plain error before. A direct scene call still throws. Inside `scene.unlocked` the node moves.

<!-- entry: behavior -->
