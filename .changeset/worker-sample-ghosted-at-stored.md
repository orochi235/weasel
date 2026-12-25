---
'@weasel-js/core': patch
---

A worker canvas's `colorAt` reads a ghosted node where the scene holds it, and leaves out proposed nodes

The ghosted node reads its stored pose, path, data and alpha.

<!-- entry: fix -->
