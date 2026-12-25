---
"@weasel-js/ui": patch
---

A tool palette's stacks remember the tool last used from them through a filter that leaves one tool or hides them all, and forget a stack removed from `stacks`.

`ToolRail` keeps a stack's memory only while it is handed the stack: pass a stack hidden for a while with its remaining members, or none. A rail with nothing to draw now renders nothing rather than an empty toolbar.

<!-- entry: fix -->
