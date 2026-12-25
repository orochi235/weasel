---
"@weasel-js/core": patch
---

`scene.applyBatch` with ops that write only outside the scene tells the scene's subscribers, so a UI reading `canUndo()` enables Undo; a `scene.batch` whose entry holds only such ops does too.

<!-- entry: fix -->
