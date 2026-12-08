---
'@weasel-js/ui': patch
---

Removing the first of a `ToolRail`'s ungrouped items keeps the items after it mounted, so a focused button keeps focus and a stack or slot keeps its state.

<!-- entry: fix -->
