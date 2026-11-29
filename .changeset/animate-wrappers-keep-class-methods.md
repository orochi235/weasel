---
'@weasel-js/core': patch
---

`animateOnSetPose` and `animateLifecycle` keep every method of a class-based adapter, each still called on that adapter.

<!-- entry: fix -->
