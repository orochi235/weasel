---
'@weasel-js/labkit': patch
---

A `ControlPanel` withholds the auto toggle of a leaf with no resolver when its going absent would close a cycle among other auto leaves, rather than throwing on the next render.

<!-- entry: fix -->
