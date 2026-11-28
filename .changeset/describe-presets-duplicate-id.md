---
'@weasel-js/core': patch
---

`describePresets` throws for two different presets sharing an id, as `<SceneCanvas features>` does, rather than leaving the second out.

<!-- entry: fix -->
