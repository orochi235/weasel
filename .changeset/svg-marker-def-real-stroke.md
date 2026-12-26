---
'@weasel-js/svg': patch
---

A marker def is drawn for the stroke it belongs to

A `<marker>` def handed its entry's `path` an invented black stroke with no width, where the canvas hands it the
line's own stroke with its width resolved, so a head whose drawing reads its stroke came out different in SVG. The
def is now drawn for the real stroke, at its width and taken back to stroke-width units, and two strokes that draw one
marker differently get a def each; the later ones carry a suffixed id and `wzl:key`, and read back as the marker. An
entry declaring `reads: []` keeps its one def.

<!-- entry: fix visual -->
