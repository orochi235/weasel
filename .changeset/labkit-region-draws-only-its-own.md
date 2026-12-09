---
'@weasel-js/labkit': patch
---

Each chrome region draws only the contributions addressed to it, so a mixed list handed to `<StatusRegion>`, `<ToolbarRegion>` or any other region no longer shows another region's rendered contributions, or lets them move its own.

<!-- entry: fix -->
