---
'@weasel-js/storage': patch
---

An edit to URL fragment storage made before the page hears of earlier navigations ends as if they had been heard first.

Records from a link are kept, an anchor comes back when no record is left, and a write the browser refuses is tried again.

<!-- entry: fix -->
