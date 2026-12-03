---
'@weasel-js/core': patch
---

A `setPose` op whose nested pose (such as kernel3d's `Pose3`) equals `from` reports a no-op through any adapter, not only one with `getNode`.

<!-- entry: fix -->
