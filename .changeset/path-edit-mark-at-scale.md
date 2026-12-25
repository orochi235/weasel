---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

A path-edit extension's `markAt` receives the view's `scale` on its target, as its `marks` and `parts` do

`pathEditTarget(id, node, path, { scale, anchorHitPx })` builds a `PathEditTarget`, and path-tools' `editTargetOf` takes an optional `scale`.

<!-- entry: fix api -->
