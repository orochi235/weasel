---
'@weasel-js/renderer': patch
---

A second WebGPU renderer on a canvas another live one draws to throws, naming WebGL as the way to share it.

Each WebGPU renderer presents the whole canvas, so a second one would erase the first's pane.

<!-- entry: fix behavior -->
