---
'@weasel-js/text': patch
---

A blank line in right-to-left text aligned by `start` or `end` with `direction: 'auto'` sits on the same edge as the lines around it, so its caret no longer jumps to the other side.

<!-- entry: fix behavior -->
