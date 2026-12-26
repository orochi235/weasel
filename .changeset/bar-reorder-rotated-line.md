---
"@weasel-js/ui": patch
---

A Cmd-drag reorder on a straight `Bar` inside a rotated or scaled ancestor reads the drag along the bar's own line, so it drops where the pointer is; a wrapped bar picks the line the pointer is across from in the same frame.

<!-- entry: fix -->
