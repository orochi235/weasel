---
"@weasel-js/core": patch
---

Replaying a layer removal's undo onto a scene that already holds a layer with that id throws, and `scene.replay` rolls back, as replaying an `addLayer` does, instead of adding a second layer with the same id.

<!-- entry: fix -->
