---
"@weasel-js/renderer": patch
"@weasel-js/pdf": patch
"@weasel-js/p-touch": patch
---

Exported screen-sized marker outlines keep the width and local paint alignment of the live renderer.

Group draw commands accept keepPaintFrame to place their children’s geometry while retaining the enclosing local paint frame.

<!-- entry: rank=10 fix visual api -->
