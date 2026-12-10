---
'@weasel-js/animator': patch
---

Taking a compositor run back to the main thread while it plays backward, by a commit, a hold, or a new tween on its target, keeps showing where it stands rather than flashing its destination for a frame.

<!-- entry: rank=-5 fix visual -->
