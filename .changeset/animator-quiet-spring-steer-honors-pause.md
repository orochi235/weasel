---
'@weasel-js/animator': patch
---

A target spring or coast with no `onTick`, steered by `setTarget` or `setVelocity` while paused, waits for its resume to finish, and one canceled after such a steer leaves nothing queued for the next frame.

<!-- entry: fix -->
