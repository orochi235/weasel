---
'@weasel-js/stroke': major
---

Dashed strokes cap both ends at a closed path's start when the pattern begins there in a gap or on a dot, keep a start dot turned to its segment, face a dot at a vertex along the segment that reached it, and put no dot on a lone moveto.

A square dot due exactly at a vertex now faces the segment arriving there rather than the one leaving, as a dot at the end of a line already does, so adding a segment after a point never turns ink already there.

<!-- entry: fix visual -->
