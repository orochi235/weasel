---
"@weasel-js/core": patch
---

`scene.loadState` clears history after the loaded document is built, so a history listener sees that document and an edit it makes lands on it instead of making the load fail.

<!-- entry: fix -->
