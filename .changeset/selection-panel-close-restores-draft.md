---
'@weasel-js/ui-canvas': patch
---

Closing a `SelectionPanel` while a live-typed value is still a draft puts the field back to what it held before the edit, rather than leaving the draft in the document with no undo step.

<!-- entry: fix -->
