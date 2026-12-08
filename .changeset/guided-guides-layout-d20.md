---
"@weasel-js/guides": patch
---

`rowSlots`, `gridSlots`, and `ringSlots` return no slots for a count that is not finite, rather than looping until memory runs out.

<!-- entry: fix -->
