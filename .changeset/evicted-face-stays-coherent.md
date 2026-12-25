---
"@weasel-js/font": patch
---

A canvas face that text still holds after the face cache drops it keeps drawing correct glyphs, and more than 256 faces in use no longer redraws a static document without end.

<!-- entry: fix perf -->
