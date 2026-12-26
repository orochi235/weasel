---
'@weasel-js/svg': major
---

A document-space gradient stays where the canvas draws it on a path whose stroke keeps a frame

A rectangle with a `'world'` radial fill, a solid stroke, and a pose scaled along one axis (or skewed) was
exported with its gradient taken into the stroke's frame, where one radius cannot undo the frame: the rings came
out as ellipses where the canvas draws circles. The path now holds the gradient in the document's coordinates and
writes the frame's inverse as the gradient's `gradientTransform`, on a def marked `wzl:held`, so the element's
transform undoes it exactly. Reading such a def neither warns about the transform nor stretches the paint, and a
scene reads it back as the `'world'` gradient it was. The same gradient under two different frames gets a def for
each. `SvgPaint`'s gradient arm gains an optional `held` matrix saying so, and `settledPaint(paint)` places such a
gradient in its element's own coordinates for a reader with no gradient transform of its own.

<!-- entry: fix api data visual -->
