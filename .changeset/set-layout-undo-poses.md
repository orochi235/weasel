---
'@weasel-js/core': major
---

Undoing a `setLayout` op outside the scene's own history puts back the poses its arrangement moved, and redoing it, a
restored history's included, writes the arranged poses again.

<!-- entry: fix data -->
