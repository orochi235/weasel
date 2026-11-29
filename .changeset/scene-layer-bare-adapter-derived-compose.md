---
'@weasel-js/core': patch
---

`buildSceneLayer` derives paths from where operands are painted, over an adapter that composes poses but has no `getWorldPose`.

<!-- entry: fix visual -->
