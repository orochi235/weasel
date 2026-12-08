---
"@weasel-js/core": patch
---

Replaying a layer move, or its undo, that would put a child's layer below its parent's throws, and `scene.replay` rolls back, as `scene.moveLayer` does.

<!-- entry: fix -->
