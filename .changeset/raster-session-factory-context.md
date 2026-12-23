---
'@weasel-js/core': patch
---

A raster session releases the WebGL 2 context of the canvas its `createCanvas` returns once it is disposed.

The session owns that canvas, and its context is lost on `dispose`. To keep a context after a render, pass it as `gl`.

<!-- entry: fix behavior -->
