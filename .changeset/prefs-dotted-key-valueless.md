---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': patch
---

The schema editor accepts a label or another valueless row keyed around or inside a setting's dotted key, such as `stroke` beside `stroke.width`, whichever is added first.

`keyProblem` takes a fifth argument, `holds` (default `true`): whether the node being keyed holds a value. `AddNodeDialog` takes `holds(kind)` to say the same of the kind picked.

<!-- entry: fix api -->
