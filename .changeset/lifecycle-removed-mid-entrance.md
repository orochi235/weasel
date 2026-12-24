---
'@weasel-js/core': patch
---

A node removed partway through its `animateLifecycle` entrance is removed at the pose it was inserted at. On an adapter without `poseTarget`, a `setPose` through the wrapper ends the entrance and stands.

<!-- entry: fix -->
