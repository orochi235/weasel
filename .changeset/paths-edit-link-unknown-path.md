---
'@weasel-js/geom': patch
---

`constrainPathsEdit` answers a null constraint for a link whose `paths` names an item that is not there, rather than throwing.

<!-- entry: fix -->
