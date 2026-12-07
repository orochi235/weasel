---
'@weasel-js/kernel3d': patch
---

3D ray picks and marquee selections visit only the nodes near the ray or the swept rectangle, rather than every node in the scene.

<!-- entry: fix perf -->
