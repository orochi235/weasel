---
"@weasel-js/path-tools": patch
---

A path-edit mark style or comb option set to `undefined` (a color, a grip radius, an arrow size) now falls back to the canvas theme's color or the default, as one left out does.

Covers the curvature comb, poise lines, direction marks, fillet widgets, constraint marks, and broken constraint links.

<!-- entry: fix -->
