---
'@weasel-js/ui': patch
---

Under `direction: rtl`, a `Slider` painter's `ctx.fractionToPosition` is the `left` of the point under a thumb there

It answers an offset from the painted box's left edge in both directions, as `ctx.shape` does. A custom `renderTrack` that used it as a distance from the right end reads `calc(100% - ${ctx.fractionToPosition(f)})` instead.

<!-- entry: behavior visual -->
