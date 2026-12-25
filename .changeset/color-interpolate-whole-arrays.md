---
'@weasel-js/animator': patch
---

A custom vertex-color `interpolate` given to a stagger or a cycle receives the node's complete color arrays, as in a tween, so it can read each anchor's index.

A stagger calls it once per distinct anchor progress in a frame and takes each anchor's four numbers from the answer; a cycle calls it once with the base rotated to the current phase and one anchor further.

<!-- entry: fix behavior -->
