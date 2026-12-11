---
'@weasel-js/modes': patch
---

`SHIPPED_TAGS` and `IMPLICIT_TAGS` are frozen like the preset modes, so pushing a tag into either throws rather than widening every mode on the page.

<!-- entry: fix -->
