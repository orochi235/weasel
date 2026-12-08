---
"@weasel-js/core": patch
---

Replaying a removal's undo onto a scene that already holds a node under a restored id throws, and `scene.replay` rolls back, instead of overwriting that node.

<!-- entry: fix -->
