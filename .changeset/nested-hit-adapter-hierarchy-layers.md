---
"@weasel-js/core": patch
---

`createNestedHitTester` passes over nodes under a hidden or locked group by the adapter's `getParent`, and takes an optional `getLayers` so nodes on a hidden or locked layer are passed over too.

<!-- entry: fix api -->
