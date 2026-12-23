---
'@weasel-js/diagram': patch
---

A data node's drawn marks stretch over the node when it is resized by `setPose`, a layout, or a live override, and keep doing so after a save and load.

The derivation is exported as `MARK_DERIVE_POSE` (`markDerivePose` for another pose geometry) and registered under `DIAGRAM_MARK` in `withDiagramRegistry`.

<!-- entry: fix api -->
