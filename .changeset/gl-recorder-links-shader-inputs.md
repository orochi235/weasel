---
'@weasel-js/renderer': patch
---

`createGLRecorder` links a program from its vertex shader's inputs: a `layout(location = N)` wins over `bindAttribLocation`, and a draw reads only attributes the program has an input for

A program linked with no attached vertex shader, or one whose source cannot be read, keeps the old answers: a bound location, or the lowest free one.

<!-- entry: fix -->
