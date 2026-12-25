---
"@weasel-js/core": patch
---

A `scene.replay` that throws partway takes back the ops it already applied outside the scene too, so retrying the step applies each of them once.

<!-- entry: fix -->
