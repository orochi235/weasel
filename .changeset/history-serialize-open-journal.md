---
'@weasel-js/history': patch
---

A history saved while a journal is open or suspended saves that journal's edits as the entry its commit would record, so after a reload undo returns to the state before the session.

<!-- entry: fix data -->
