---
"@weasel-js/renderer": minor
"@weasel-js/core": patch
---

Failed image loads are protected by the canvas frame that requested them.

If you build commands for your own renderer, call `renderer.withImageReads` around both the build and the call to `render`. Reads outside a scope count toward the shared target of 256 failed images.

<!-- entry: new api -->
