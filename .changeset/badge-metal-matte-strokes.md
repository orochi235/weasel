---
'@weasel-js/ui': patch
---

The `metal` Badge effect's bezel and rim fade out with `specularity`, so a `specularity` of 0 draws a matte badge with neither.

Both strokes are lighter at the default `specularity` of 0.6, where they were drawn at 76% and 84% of `bezelAlpha` and `rimAlpha` and are now drawn at 60%.

<!-- entry: fix visual -->
