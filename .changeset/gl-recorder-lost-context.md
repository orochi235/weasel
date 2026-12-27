---
"@weasel-js/renderer": major
---

While its context is lost, `createGLRecorder` records calls without acting on them, and answers queries as WebGL does.

A `create…` call then returns a handle that stays dead after the restore, `is…` queries answer false, and status, parameter, and context attribute queries answer `null`. A test that sets up GL resources during a loss must wait for `webglcontextrestored`.

<!-- entry: fix -->
