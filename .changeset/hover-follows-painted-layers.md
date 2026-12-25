---
'@weasel-js/core': patch
---

A layer that stops being painted while hovered (hidden, dropped from `layerOrder`, removed, or replaced) hears one `onUncapturedLeave`, and hover reaches only the layers that are painted.

A hidden layer that never heard a move gets no leave, and of two layers sharing an id only the painted one hears hover.

<!-- entry: fix -->
