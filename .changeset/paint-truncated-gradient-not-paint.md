---
'@weasel-js/paint': patch
'@weasel-js/prefs-schema': patch
---

`isPaint` refuses a built-in paint missing a field it is drawn from, such as a gradient with no stops, so a paint setting stored that way reads as its default rather than crashing its swatch.

<!-- entry: fix -->
