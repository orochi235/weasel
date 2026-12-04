---
'@weasel-js/svg': patch
---

Export no longer gives a gradient, pattern, clip path, text stroke cut, or marker def an id one of the nodes already carries; it takes the next free id instead.

<!-- entry: fix -->
