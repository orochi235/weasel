---
'@weasel-js/font': patch
---

`warmFonts` rejecting for a family it cannot load no longer leaves an unhandled rejection from a load it had already started for an earlier entry.

<!-- entry: fix -->
