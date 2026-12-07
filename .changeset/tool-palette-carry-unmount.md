---
'@weasel-js/ui': patch
---

Unmounting a `ToolPalette` mid-carry cancels the carry, so releasing the pointer afterward drops no tool.

<!-- entry: fix -->
