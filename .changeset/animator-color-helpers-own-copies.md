---
'@weasel-js/animator': patch
---

`tweenVertexColors` and `staggerVertexColors` now paint their path between the colors they were given, so a caller who edits its `from` or `to` array mid-tween no longer sees frames that disagree with where the tween ends.

<!-- entry: rank=-5 fix -->
