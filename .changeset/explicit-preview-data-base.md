---
'@weasel-js/core': major
'@weasel-js/routing': major
---

Gesture previews apply their own data edits over the latest data shown in each view.

Return `{ base, value }` from `previewData(id)`, using as `base` the node data you used to build `value`. Return `undefined` when the gesture has no data proposal for that id.

<!-- entry: rank=10 fix api breaking -->
