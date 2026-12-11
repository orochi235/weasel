---
'@weasel-js/audio': patch
---

A stream voice ends, calling `onDone` and freeing its voice slot, when its element is paused outside the engine: by its controls, the page, or the OS's media keys.

<!-- entry: fix -->
