---
'@weasel-js/path-tools': patch
---

A constraint holding an anchor on a segment the path does not have shows as a conflict

This covers a path's own `onPath` and a constraint link whose two segment anchors no segment joins, such as opposite
corners of a square.

<!-- entry: fix -->
