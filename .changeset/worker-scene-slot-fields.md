---
"@weasel-js/core": major
---

SceneCanvas worker mode rejects page-only scene slot fields.

Remove `cache`, `clipOf`, `flagsOf`, and `shapes` from the worker scene slot. Set up the scene's shapes and clipping in the worker module.

<!-- entry: rank=0 breaking fix -->
