---
'@weasel-js/animator': patch
---

A target or spring over an array keeps the axis count it started with when the caller later resizes the array it was read from, rather than emitting values of the new length or writing past its axes.

<!-- entry: rank=-5 fix -->
