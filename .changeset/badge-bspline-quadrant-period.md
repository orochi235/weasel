---
'@weasel-js/ui': patch
---

`octantBSplineRadius` in `quadrant` mode repeats with period 1 at every `s`, as its docs say, instead of clamping outside 0..1

<!-- entry: fix -->
