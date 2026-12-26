---
"@weasel-js/renderer": patch
---

The vertex upload tracker lists vertex data written through any buffer target once a vertex buffer holds it, and leaves out a write WebGL refuses.

`bufferData` with `null` no longer throws in the recorder. A write with no buffer bound, or one past the end of its buffer, is still in `calls` but is no upload.

<!-- entry: rank=-5 fix -->
