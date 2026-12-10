---
'@weasel-js/diagram-formats': patch
---

Importing draw-style XML where two cells share an id keeps each shape at its own place, and a connector or child naming that id attaches to the last such cell before it, as a draw app reads it.

<!-- entry: fix data -->
