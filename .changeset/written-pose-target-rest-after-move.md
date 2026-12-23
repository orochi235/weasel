---
'@weasel-js/core': patch
---

`createWrittenPoseTarget` calls `onRest` once as each move ends, and not for a pose committed at rest.

<!-- entry: fix -->
