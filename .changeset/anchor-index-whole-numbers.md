---
'@weasel-js/geom': patch
---

Anchor edits ignore an anchor or segment index that is not a whole number, rather than truncating it and editing a neighbor: `deleteAnchorsAt` deletes nothing for `1.5`, `insertAnchorOnSegment` returns -1, and `locateAnchor`, `anchorAt`, `flatAnchorIndex`, and `segmentEnds` find nothing.

<!-- entry: fix -->
