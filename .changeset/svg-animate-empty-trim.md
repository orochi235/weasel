---
'@weasel-js/svg': patch
---

The animated SVG writers leave a node's fill and its own `visibility` track alone while its trim is empty. `dashTracksOf` answers no `visibility` track.

<!-- entry: fix -->
