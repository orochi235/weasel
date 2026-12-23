---
'@weasel-js/ui': patch
---

`Slider` thumbs at the same place can each be pressed: they share the hit area, in order along the track

The focused thumb draws on top. Every multi-thumb slider gets this, `TokenPanel` scales and `GradientEditor` stops included.

<!-- entry: fix -->
