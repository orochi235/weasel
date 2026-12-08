---
'@weasel-js/path-tools': patch
---

A mode-backed path-edit host keeps its open path when its mode registry throws on the switch, rather than reporting no path open while the mode stays in path edit.

<!-- entry: fix -->
