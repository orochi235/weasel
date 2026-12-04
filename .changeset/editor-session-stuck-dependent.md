---
'@weasel-js/editor': patch
---

`writeSession` answers false and leaves the stored document alone when an old dependent, such as an undo stack, cannot be removed first, rather than saving the document beside a stack that would replay against it.

<!-- entry: fix -->
