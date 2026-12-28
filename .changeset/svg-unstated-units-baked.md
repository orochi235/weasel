---
'@weasel-js/svg': patch
---

A gradient or pattern with no `units`, or `'screen'` ones, moves with a group's transform when `svgNodesToKitDrafts` bakes it, landing where `serializeSvg` draws it.

<!-- entry: fix visual -->
