---
'@weasel-js/svg': minor
---

`svgClipBinder` resolves `<id>.display`, which shows an element at 1 and hides it at 0, so a nested timeline track's `shown` can hide what it imports.

`SvgClipScene` now asks for `isHidden` and `setHidden`, which a core `Scene` has: a committed 0 hides the element's node, and a shown one hides each leaf under it for that frame.

<!-- entry: api new -->
