---
"@weasel-js/core": patch
---

A `kit:add`, `kit:move`, or `kit:remove` replayed onto a scene that lacks a parent or node it names now throws before changing anything, so `scene.replay` rolls back cleanly instead of leaving a node outside the tree.

<!-- entry: fix -->
