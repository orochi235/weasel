---
'@weasel-js/routing': major
'@weasel-js/editing': major
---

A drag let go outside the window commits where it was last drawn, not where the pointer comes back in

A release the page never saw no longer adds the pointer's return point to the drag's trail, and the insert, move, resize, rotate, and clone drags commit their last frame.

<!-- entry: fix -->
