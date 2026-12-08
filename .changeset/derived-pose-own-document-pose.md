---
"@weasel-js/core": patch
---

A `derivePose` that asks for its own node's `documentPose` gets the pose the document derives, not the authored pose a false cycle fell back to.

<!-- entry: fix -->
