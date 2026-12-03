---
'@weasel-js/guides': patch
'@weasel-js/diagram': patch
'@weasel-js/editing': patch
---

Several children dragged into a layout container land together, in drag order, against the container as it was before the drag.

This holds for `slots`, `pack`, `tileGrid`, `quadtree`, `snapPoint` and the diagram lane stack.

<!-- entry: fix -->
