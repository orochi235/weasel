---
'@weasel-js/text': patch
---

`caretIndexAt` places the caret by the nearer edge of a character whose letter spacing is tighter than its glyph, and returns the end of the line for a click past the character reaching farthest right.

<!-- entry: fix -->
