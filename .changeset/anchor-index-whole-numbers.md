---
'@weasel-js/geom': patch
---

Anchor edits ignore an anchor or segment index that is not a whole number. `deleteAnchorsAt` deletes nothing for `1.5` rather than its neighbor, `insertAnchorOnSegment` returns -1, and `locateAnchor`, `anchorAt`, `flatAnchorIndex`, and `segmentEnds` find nothing.

<!-- entry: fix -->
