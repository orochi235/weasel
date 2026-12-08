---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': patch
---

The schema editor refuses to move a setting that has an alias, or a group holding one, into an `object` setting, where the alias could no longer show it: the tree and the preview offer no place there, and `moveNodes` throws.

`moveProblem(root, paths, target)` says why a move would be refused, or returns `null`.

<!-- entry: fix api behavior -->
