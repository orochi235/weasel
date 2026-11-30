---
'@weasel-js/core': patch
---

Resizing a `SceneCanvas` through its `width` and `height` props no longer rereads its theme colors on every step.

<!-- entry: fix perf -->
