---
'@weasel-js/renderer': patch
---

An image whose `setImageLoader` loader throws rather than rejecting fails instead of loading forever. `imagePending`, `imageLoadsSettled`, and `retryImage` see it.

<!-- entry: fix -->
