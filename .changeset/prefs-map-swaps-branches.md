---
'@weasel-js/prefs': patch
---

A schema editor's saved undo history keeps its alternate branches in the form it saves, so switching to one after a reload restores the whole document rather than a bare schema.

<!-- entry: fix -->
