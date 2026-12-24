---
'@weasel-js/core': patch
---

Undo and redo from a saved history warn when a node's function or layout was not in the registry. The warning is in the `scene` debug namespace, and the node comes back without that function or layout.

<!-- entry: fix data -->
