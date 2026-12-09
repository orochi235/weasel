---
'@weasel-js/core': patch
---

On a canvas handed its `tools` after mounting, Escape returns to the tool that was active when the takeover arrived, rather than doing nothing or picking the canvas's own initial tool.

<!-- entry: fix -->
