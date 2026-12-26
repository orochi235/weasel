---
"@weasel-js/core": patch
---

`usePublishPointer` counts a shadow root's content as inside its host, and slotted content as inside the surface that slots it.

A drag on a canvas in a shadow root keeps that canvas's camera over a surface on the host, and a drag released over slotted content keeps its point.

<!-- entry: fix -->
