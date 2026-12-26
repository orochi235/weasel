---
'@weasel-js/renderer': patch
---

`createGLRecorder` tracks a vertex buffer written through any target, `copyBufferSubData` included, and answers `COPY_READ_BUFFER` and `COPY_WRITE_BUFFER`

<!-- entry: fix -->
