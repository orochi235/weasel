---
'@weasel-js/editing': patch
---

Releasing a layout drop no longer throws when its container, a dragged node, or a reflowed sibling was removed during the drag: a missing container lands nothing, and a missing node is left out.

<!-- entry: fix -->
