---
'@weasel-js/core': patch
---

A hovered layer that stops being painted hears one `onUncapturedLeave`, and hover reaches only painted layers

A hidden layer that never heard a move gets no leave, and of two layers sharing an id only the painted one hears hover.

<!-- entry: fix -->
