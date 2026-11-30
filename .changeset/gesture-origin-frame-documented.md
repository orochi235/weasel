---
'@weasel-js/core': patch
---

`GestureContext.origin` and `RotateBehavior` now say which frame each action's start poses are in: as stored for a move, which a behavior reads through `frames.toWorld`, and already in world for a clone or a rotate, which it reads as they are.

<!-- entry: fix -->
