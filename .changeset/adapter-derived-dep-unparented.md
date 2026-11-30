---
'@weasel-js/core': patch
---

A derived node over a bare composing adapter reads a dependency inside a frame where the canvas draws it, though the adapter's nodes carry no `parent` and it has no `getParent`.

<!-- entry: fix -->
