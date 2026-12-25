---
'@weasel-js/animator': patch
---

A custom vertex-color `interpolate` receives the node's complete color arrays in a stagger and a cycle, as in a tween.

A stagger calls it once per distinct anchor progress in a frame and takes each anchor's four numbers from the answer; a cycle calls it once with the base rotated to the current phase and one anchor further.

<!-- entry: fix behavior -->
