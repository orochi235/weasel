---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': minor
---

Editing one field of an object attribute on a node holding a scalar starts from what `fromScalar` lifts it to.

`setObjectField` takes the attribute schema as an optional fifth argument to find the attribute's `fromScalar`; the editor's Attributes pane passes it.

<!-- entry: fix api -->
