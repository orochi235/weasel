---
'@weasel-js/text': patch
---

A blank line in right-to-left text sits on the same edge as the lines around it under `direction: 'auto'`.

This holds for `align: 'start'` and `'end'`, so the caret on the blank line no longer jumps to the other side.

<!-- entry: fix behavior -->
