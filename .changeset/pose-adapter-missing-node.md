---
'@weasel-js/core': patch
---

`scenePoseAdapter(scene).getPose` asked for a node the scene no longer holds throws a `SceneMembershipError` naming it, rather than a `TypeError` from inside the pose fold.

<!-- entry: fix -->
