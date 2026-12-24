---
"@weasel-js/text": patch
---

Tracked or rotated Hebrew and Arabic in a Markdown renderer paints right to left with no bidi engine registered, where the run holds only right-to-left letters.

<!-- entry: fix visual -->
