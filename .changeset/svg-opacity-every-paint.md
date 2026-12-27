---
"@weasel-js/svg": minor
---

An imported `opacity`, still or animated, also fades markers' own colors, text frame shadows, and group boxes.

A group draft from `svgNodesToKitDrafts` now carries `fade`, as a leaf's does, where an animated opacity reaches the box it paints. Code that took `fade` to mean a leaf has to check `kind`.

<!-- entry: fix api visual -->
