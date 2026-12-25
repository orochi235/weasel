---
'@weasel-js/core': patch
---

The test hook's `getScene()` returns a copy, so a test writing to a typed array in it leaves the scene's payload as it was.

<!-- entry: fix -->
