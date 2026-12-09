---
'@weasel-js/core': patch
---

`scene.loadState` reads an old save under the scene's own composition even when its options object also carries one, so nodes land where the save put them.

<!-- entry: fix data -->
