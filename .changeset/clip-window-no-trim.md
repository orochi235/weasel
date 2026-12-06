---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
---

An untrimmed stroke made only of zero-length subpaths draws its round or square dots when the renderer clips it from its ribbon.

`clipWindow` takes `undefined` for no trim: the whole ribbon, where `{}` spans no length on such a path.

<!-- entry: fix visual api -->
