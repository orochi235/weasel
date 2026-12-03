---
'@weasel-js/svg': minor
---

`svgClipBinder` resolves `<id>.display`, which shows an element at 1 and hides it at 0, as a nested timeline's `shown` needs.

`SvgClipScene` now asks for `isHidden` and `setHidden`, which a core `Scene` has: a committed 0 hides the element's node, and a shown one hides each leaf under it for that frame.

<!-- entry: api new -->
