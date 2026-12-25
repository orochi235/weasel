---
'@weasel-js/ui': major
---

Switching a `PaintInput` or `GradientEditor` kind mid-pick converts the color the owner applied, when its `onChange` returns one, not the raw pick

<!-- entry: fix -->
