---
'@weasel-js/labkit': minor
---

A lens offers its Token and Contrast readouts only on a host that draws them, and the Pixel grid only with a Pixels source.

A readout already on can still be turned off.

A host drawing its own readouts through `<LensOverlay renderReadouts>` passes `readouts: true` to `createLensApi`, or their actions stay disabled. `LensActionApi` gains an optional `readoutAvailable`, and `LensChrome` a `hostReadouts` prop.

<!-- entry: fix api -->
