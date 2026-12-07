---
'@weasel-js/labkit': minor
---

A Pixels lens and its capture over a `<CanvasStack>` crop at the backing store's own scale, as the eyedropper reads it, so all three agree on the pixel under the reticle at a fractional DPR.

`drawCanvasLens` takes a `sourceSize`, the CSS size the stack's canvases are laid over, and `lensSourceRect` takes a scale per axis as well as one number.

<!-- entry: fix api -->
