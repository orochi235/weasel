---
'@weasel-js/core': patch
---

`useViewAnimation` can start a camera move after it is given another animator while the old one is still moving the view

The move ends what the old animator was adding, where it stands.

<!-- entry: fix -->
