---
'@weasel-js/renderer': patch
---

Disposing a renderer whose canvas cannot remove event listeners no longer throws. Such a canvas is no longer watched for context loss.

<!-- entry: fix -->
