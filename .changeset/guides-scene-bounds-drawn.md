---
'@weasel-js/guides': minor
---

`siblingBounds` and `worldBoundsOf` measure each node as drawn, stroke included, matching the gaps the spacing snap finds.

They read each node through its pose descriptor's `forNode`. A new `includeStroke: false` option reads the pose box alone, and `scale` resolves a screen-pixel stroke width.

<!-- entry: fix api -->
