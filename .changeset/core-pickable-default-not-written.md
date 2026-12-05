---
'@weasel-js/core': patch
---

`toJSON` no longer writes `pickable: true` on a pickable node: like every other flag, `pickable` is written only off its default, as `SerializedNode` documents.

<!-- entry: fix data -->
