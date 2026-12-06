---
'@weasel-js/geom': minor
---

A constraint on a segment stays on that segment when an edit copies one of its anchors, as opening a closed subpath at an anchor does: `constrainPathsEdit` picks the copy that still forms the segment, and `remapConstraints` takes the edited path as an optional third argument to do the same.

<!-- entry: fix api -->
