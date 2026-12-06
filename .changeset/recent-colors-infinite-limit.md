---
'@weasel-js/ui': patch
---

`createRecentColorsStore` reads an infinite `limit` as the default 12, as it does a NaN, so the recent-colors list stays bounded.

<!-- entry: fix -->
