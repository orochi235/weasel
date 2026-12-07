---
'@weasel-js/svg': patch
---

A saved path stroke aligned inside or outside its edge with a `{ px }` width keeps that screen width when the SVG is displayed larger or smaller. One with per-vertex widths, a nib, a trim, or a marker is still written as its outline, with a warning that its width scales with the SVG.

<!-- entry: fix visual -->
