---
'@weasel-js/animator': patch
---

`solveIk` without a `pole` keeps the bend direction a two-joint chain's input pose has, even when the target jumps to the other side of the elbow.

<!-- entry: fix -->
