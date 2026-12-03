---
'@weasel-js/animator': patch
---

`toClip` throws, naming the track, on a nested track's remap curve holding a point that is not finite, instead of writing it as `null`.

<!-- entry: fix data -->
