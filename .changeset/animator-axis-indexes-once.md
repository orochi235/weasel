---
'@weasel-js/animator': patch
---

`target.axisIndexes` and `jointAxes` now answer each axis once, where it is first named, so naming a joint and one of its own axes (`['knee', 'knee.rotation']`), or a joint twice, no longer lists an axis twice.

<!-- entry: rank=-5 fix -->
