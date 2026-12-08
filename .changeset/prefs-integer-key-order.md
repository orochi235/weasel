---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

The schema editor offers no drop that would put a number key, such as `2025`, after a named one among its siblings, which an object cannot keep, and `moveNodes` throws on one, rather than showing a move that silently does nothing.

<!-- entry: fix behavior -->
