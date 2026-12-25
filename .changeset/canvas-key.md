---
"@weasel-js/core": minor
---

A layer shared by several canvases can tell which one is drawing it: `CanvasExtensionApi.canvasKey` names each canvas, and `canvasKeyFrom(data)` reads the same object from any draw envelope it hands a layer, its views' included.

A contribution's `overlay` keeps what each canvas's `attach` gave it under that key, and finds it again in `draw`.

<!-- entry: new api -->
