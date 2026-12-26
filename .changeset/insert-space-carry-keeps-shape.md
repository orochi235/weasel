---
'@weasel-js/editing': major
---

Space carries the shape being drawn without resizing it, and resizing resumes from where it was carried

A carry moves the last accepted shape with its start: a target-held end, a behavior's extent, and Alt pressed partway no longer resize it, a behavior's `current` answer is ignored, and its `start` answer moves the whole shape. An explicit polygon or star `center` moves with it, the end's snap landing survives a carry that does not move the shape, and letting go of Space resumes from the carried end rather than jumping to the pointer.

<!-- entry: fix -->
