---
"@weasel-js/renderer": major
---

`createGLRecorder` treats every handle from before a context loss or restore as dead, and its `isContextLost()` answers true from the loss to the restore.

A dead framebuffer, program, buffer, or vertex array binds nothing, `getUniformLocation` answers `null` for a dead program and `getAttribLocation` `-1`; a handle the recorder never minted is still accepted. Relinking a program also invalidates its earlier uniform locations, as WebGL does.

<!-- entry: fix -->
