---
'@weasel-js/core': patch
---

Each `<SceneCanvas worker>` warns about its own layer groups that name a worker-painted layer, even when another canvas already warned about a group with the same id.

<!-- entry: fix -->
