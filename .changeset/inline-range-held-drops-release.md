---
'@weasel-js/ui': patch
---

A disabled or read-only `InlineRange` no longer calls its `onPointerUp`, `onKeyUp`, `onMouseUp`, or `onClick`, as it already dropped the presses that lead to them.

<!-- entry: fix -->
