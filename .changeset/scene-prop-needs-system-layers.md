---
'@weasel-js/core': patch
---

A JSON `scene` passed to `<SceneCanvas>` without `systemLayers` is now a type error, as loading it already failed at runtime.

<!-- entry: fix -->
