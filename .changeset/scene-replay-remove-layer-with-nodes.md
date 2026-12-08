---
"@weasel-js/core": patch
---

Replaying a layer removal onto a scene where a node still sits on that layer throws, and `scene.replay` rolls back, instead of leaving the node on a layer the scene no longer draws.

<!-- entry: fix -->
