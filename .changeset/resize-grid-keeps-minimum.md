---
'@weasel-js/editing': patch
---

A resize on a scene with an output grid never commits a node below its `data.minSize`: a size the minimum stops is rounded up to the next grid step that meets it.

<!-- entry: fix -->
