---
"@weasel-js/core": minor
---

`createNestedHitTester` gates by the adapter's `getParent`, and takes an optional `getLayers`

Nodes under a hidden or locked group are passed over whatever their own `parent` field says, and nodes on a hidden or locked layer are passed over when the adapter lists its layers.

<!-- entry: fix api -->
