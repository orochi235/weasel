---
"@weasel-js/renderer": patch
---

The WebGL test recorder's `isTexture` answers true from a texture's first bind, and false once its context is lost.

<!-- entry: rank=10 fix -->
