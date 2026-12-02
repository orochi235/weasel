---
'@weasel-js/core': patch
---

A `<SceneCanvas worker>` whose layer order leaves out every worker-painted layer reports its status as `running` rather than `starting` forever.

<!-- entry: fix -->
