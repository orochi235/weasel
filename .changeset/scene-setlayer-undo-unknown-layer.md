---
"@weasel-js/core": patch
---

Replaying the undo of a `setLayer` onto a scene without the layer it restores throws, and `scene.replay` rolls back, instead of leaving the node on a layer the scene does not hold.

<!-- entry: fix -->
