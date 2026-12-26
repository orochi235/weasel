---
'@weasel-js/tiles': patch
---

A `TilePyramid` frame never draws a payload freed by a release run during its own trim, which may clear the pyramid or replace a drawn tile.

<!-- entry: fix -->
