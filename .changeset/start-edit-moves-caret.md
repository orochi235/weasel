---
'@weasel-js/text-dom': patch
'@weasel-js/text-tools': patch
---

`startEdit` on the node already being edited moves the caret where its `caret` option says and focuses the overlay, keeping what was typed. Without a `caret` it still does nothing.

<!-- entry: fix behavior -->
