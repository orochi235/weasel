---
"@weasel-js/ui": patch
---

`ToolPalette`'s carry no longer picks its tool on the release after the window lost focus mid-drag

A carry canceled by a window blur left the pointer down, and its release over the button picked the tool. It is now swallowed, as a release after Escape already was.

<!-- entry: fix -->
