---
'@weasel-js/renderer': patch
'@weasel-js/core': patch
---

Releasing an image while it loads tells `subscribeImageReady` listeners, so a render worker waiting on that SVG gets it loaded again instead of waiting forever

<!-- entry: fix -->
