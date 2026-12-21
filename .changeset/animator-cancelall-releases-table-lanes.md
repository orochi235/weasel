---
'@weasel-js/animator': patch
---

`cancelAll` lets go of a target table whose row animations it canceled before a frame, rather than holding it until the animator's next frame.

<!-- entry: fix -->
