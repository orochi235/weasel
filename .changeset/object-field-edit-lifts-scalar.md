---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

Editing one field of an object attribute on a node that holds a scalar keeps what the attribute's `fromScalar` lifts it to, rather than starting from an empty object.

`setObjectField` takes the attribute schema as an optional fifth argument to find the attribute's `fromScalar`; the editor's Attributes pane passes it.

<!-- entry: fix api -->
