---
'@weasel-js/ui': patch
---

A `ToolPalette` tool that `carryTool` carries is no longer also natively draggable when `onToolDragStart` is set, so a browser drag can't cancel its carry; `onToolDragStart` still serves the tools `carryTool` returns `null` for.

<!-- entry: fix -->
