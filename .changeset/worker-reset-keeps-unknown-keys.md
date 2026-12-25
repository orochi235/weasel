---
'@weasel-js/core': patch
---

A render worker built with `scene: { unknownKeys: 'skip' }` reads every full resync of the scene that way, not only the first

<!-- entry: fix -->
