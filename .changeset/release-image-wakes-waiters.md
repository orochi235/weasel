---
'@weasel-js/renderer': patch
'@weasel-js/core': patch
---

Releasing an image mid-load tells `subscribeImageReady` listeners, so a render worker waiting on it loads it again

<!-- entry: fix -->
