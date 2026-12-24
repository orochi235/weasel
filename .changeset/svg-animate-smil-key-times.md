---
'@weasel-js/svg': patch
---

`serializeSmilAnimatedSvg` writes key times to the microsecond, so keys a few milliseconds apart in a long clip stay apart.

<!-- entry: fix data -->
