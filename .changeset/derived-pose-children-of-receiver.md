---
"@weasel-js/core": patch
---

Resolving a pose that derives from its children calls a custom `PoseSource`'s `childrenOf` as a method of that source, so one that reads `this` works.

<!-- entry: fix -->
