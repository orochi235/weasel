---
'@weasel-js/geom': patch
---

`growAnchorSelection` drops a selected index that is not a whole number, as it already drops one past the path's anchors.

<!-- entry: fix -->
