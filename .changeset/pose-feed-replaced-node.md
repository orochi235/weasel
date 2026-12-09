---
'@weasel-js/core': patch
---

`createPoseFeed` reports a node replaced under the same id as changed, so a renderer draws its new kind even when its pose, data, and layer are the same objects.

<!-- entry: fix visual -->
