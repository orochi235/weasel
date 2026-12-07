---
'@weasel-js/renderer': patch
---

On a canvas whose CSS size is fractional, retained groups and effect buffers measure each axis by its own device scale, so a retained surface no longer cuts off content near the bottom or reuses its pixels at the wrong vertical alignment after a pan.

<!-- entry: fix visual -->
