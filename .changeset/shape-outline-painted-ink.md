---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

A shape-following selection outline and its mask follow the ink a node paints, filled open paths and hollow strokes included.

A painter's `ink` can answer `hollow: true` beside `filled: true` where the interior is grabbable and nothing paints it.

<!-- entry: fix visual api -->
