---
"@weasel-js/cursor": patch
---

`placeCursorPath` and `markedGlyph` keep full precision, so a mark holding an almost complete ring draws it.

Coordinates in the returned path data are no longer rounded to two decimals; compare them as numbers rather than as strings.

<!-- entry: fix visual -->
