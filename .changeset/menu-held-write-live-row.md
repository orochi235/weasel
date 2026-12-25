---
'@weasel-js/menu': patch
---

A value row written through an entry captured before a redraw writes the row now in its place, and takes no write once that row is disabled

A row the redraw removed still writes through its own setter.

<!-- entry: fix -->
