---
'@weasel-js/renderer': patch
---

A retained group panned on a viewport near the GPU's largest texture side keeps to the viewport instead of asking for a surface wider than the device can hold.

<!-- entry: fix visual -->
