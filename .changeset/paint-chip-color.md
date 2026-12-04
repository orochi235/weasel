---
'@weasel-js/paint': minor
---

`paintChipColor(paint)` gives one CSS color that stands for a paint in a chip too small to draw it.

A gradient answers its midpoint in its own blend space, a tile pattern the color it draws with, and every color is faded by the paint's `opacity`. A paint with no single color, such as an image, answers `undefined`.

<!-- entry: api -->
