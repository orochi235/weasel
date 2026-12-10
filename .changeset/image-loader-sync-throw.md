---
'@weasel-js/renderer': patch
---

An image loader installed with `setImageLoader` that throws rather than rejecting leaves its image failed, not loading forever, so `imagePending`, `imageLoadsSettled`, and `retryImage` see it.

<!-- entry: fix -->
