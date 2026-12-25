---
'@weasel-js/animator': minor
---

`createTarget` takes `overwritten`, and an animation stopped or canceled after another writer leaves that writer's value committed

`overwritten?()` answers whether something else has written the committed value since an animation on the target last did; while it answers true, a stopping animation adds nothing to it, as `stop({ commit: false })` does. A scene's pose targets pass it, so canceling a tween or a coast right after an undo leaves the undone pose.

<!-- entry: fix api -->
