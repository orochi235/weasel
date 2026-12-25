---
'@weasel-js/labkit': patch
---

Two tabs opening a lab from old storage at once convert it one at a time under a Web Lock, so the second never writes the old document over an edit made in the first.

<!-- entry: fix data -->
