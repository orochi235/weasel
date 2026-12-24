---
"@weasel-js/core": patch
---

`createNestedHitTester` never answers a container marked `pickable: false`

A click or an alt-click goes to the nearest pickable container, or to the leaf itself.

<!-- entry: fix -->
