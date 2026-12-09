---
'@weasel-js/kernel3d': patch
'@weasel-js/core': minor
---

A 3D click and marquee pass over a hidden, locked, or unpickable solid, as a 2D one does, so a click on a hidden solid reaches the one behind it.

core exports `passesPickGates`, the gates its pick walk applies to each node before its shape test.

<!-- entry: fix api -->
