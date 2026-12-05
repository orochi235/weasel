---
'@weasel-js/geom': patch
---

A closed subpath of one anchor with a handle, a cubic looping back to that anchor, counts as the segment it draws: `segmentEnds` names it, so `directionMarks` marks it, `segmentsBetweenAnchors` and `convertSegments` select and convert it, `poiseLines` gives it a grip, `insertAnchorOnSegment`, `bendSegment`, `addExtremaAnchors`, `curvatureComb`, `kneadPath`, and `nearestSegmentT` reach it, and `resamplePath` spreads anchors round it, where all of them passed it by. `bendSegment` leaves such a loop's handles as the bend sets them even when its anchor is smooth.

<!-- entry: fix -->
