---
'@weasel-js/editor': patch
---

`useSessionPersistence` saves only after the scene or its undo stack changes, so a pan or any other render of the app no longer encodes the document.

<!-- entry: perf -->
