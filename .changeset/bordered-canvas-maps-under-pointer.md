---
'@weasel-js/routing': patch
'@weasel-js/core': patch
'@weasel-js/hud': patch
'@weasel-js/text-tools': patch
'@weasel-js/diagram': patch
'@weasel-js/labkit': patch
---

A pointer on a canvas with a border or padding lands on the pixel under it, in every client-to-canvas mapping and readback.

`clientToCanvas`, `canvasToClient`, `dragPointOf`, `<SceneCanvas>`'s `clientToWorld`, `useHandleDrag` and `useElementSize` now measure an element's content box, inside its border and padding, where they measured its border box. Code that offset these results by a border or padding of its own should drop that offset.

<!-- entry: rank=5 fix behavior -->
