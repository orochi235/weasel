---
'@weasel-js/text-dom': patch
---

`useTextEdit` works in the document its container is in: an editor mounted in a same-origin iframe opens with its caret or selection there, and reads, restores, and styles that document's selection.

<!-- entry: fix -->
