---
'@weasel-js/editing': patch
---

The eyedropper waits for a `colorAt` promise made in another realm, such as a same-origin iframe, and picks the color it resolves to.

<!-- entry: fix -->
