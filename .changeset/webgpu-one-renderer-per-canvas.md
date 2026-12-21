---
'@weasel-js/renderer': patch
---

A second WebGPU renderer opened on a canvas another live WebGPU renderer draws to throws, naming WebGL as the way to share a canvas, since each WebGPU renderer presents the whole canvas and would erase the other's pane.

<!-- entry: fix behavior -->
