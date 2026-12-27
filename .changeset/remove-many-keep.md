---
"@weasel-js/core": minor
---

`scene.removeMany` and `scene.removalClosure` take a `keep` option naming nodes the removal leaves in place, and an adapter can offer `removeNodes(ids, keep)` for ops to do the same.

<!-- entry: new api -->
