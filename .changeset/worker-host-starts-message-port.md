---
'@weasel-js/core': minor
---

`hostSceneRender` paints over a `MessagePort` handed to it fresh: it calls the port's `start()` once listening, through a new optional `RenderPort.start`

<!-- entry: fix api -->
