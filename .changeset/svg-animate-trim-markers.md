---
'@weasel-js/svg': patch
---

The animated SVG writers skip a trim on a stroke with markers, with a warning, since a dash leaves the markers where they are.

<!-- entry: fix -->
