---
'@weasel-js/audio': patch
---

`AudioEngine.dispose()` finishes tearing everything down when a graph node's dispose hook throws, then rethrows that error.

<!-- entry: fix -->
