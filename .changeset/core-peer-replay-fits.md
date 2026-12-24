---
'@weasel-js/core': patch
---

`Scene.replay` throws and changes nothing for any peer op the scene could not make itself. Examples are a move into the node's own descendant, a child put on a layer below its parent's, and an edit to a system layer.

<!-- entry: fix -->
