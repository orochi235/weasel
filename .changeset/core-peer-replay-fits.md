---
'@weasel-js/core': patch
---

`Scene.replay` throws and changes nothing for any peer op the scene could not make itself, such as a move into the node's own descendant, a child put on a layer below its parent's, or an edit to a system layer.

<!-- entry: fix -->
