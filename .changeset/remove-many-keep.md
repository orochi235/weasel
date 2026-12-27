---
"@weasel-js/core": minor
---

`scene.removeMany` and `scene.removalClosure` take a `keep` option: nodes the removal leaves in place.

An adapter can offer `removeNodes(ids, keep)` so that ops do the same.

<!-- entry: new api -->
