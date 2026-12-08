---
'@weasel-js/ui-canvas': patch
---

Canceling or releasing a `SelectionPanel` drag on a node locked mid-drag returns the node to where the drag began and keeps it locked, rather than throwing and leaving the preview in the scene.

<!-- entry: fix -->
