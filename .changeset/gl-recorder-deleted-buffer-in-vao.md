---
'@weasel-js/renderer': major
---

`createGLRecorder` still gives a draw the uploads of a buffer deleted while another vertex array held it, as WebGL keeps that buffer alive

<!-- entry: fix -->
