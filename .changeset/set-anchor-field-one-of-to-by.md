---
'@weasel-js/core': patch
'@weasel-js/path-tools': patch
---

`setAnchorField` takes exactly one of `to` and `by`: `SetAnchorFieldParams` no longer typechecks with both or neither, and the action warns and changes nothing when given them

<!-- entry: fix -->
