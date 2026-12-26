---
'@weasel-js/svg': patch
---

A gradient stop with a color it cannot read keeps its `stop-opacity`

A stop whose `stop-color` does not parse was read as opaque black. It is now black at its own `stop-opacity`, as SVG
paints it.

<!-- entry: fix data -->
