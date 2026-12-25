---
"@weasel-js/paint": patch
"@weasel-js/theme": patch
---

Palette resolution reads each sequence item once, answers null for functions that return each other, and lists an entry's colors exactly as resolving each by index does.

A sequence item that builds on earlier ones costs each of them once rather than replaying the sequence. `resolvePaletteColors` yields, for each index, what `resolvePaletteColor` gives for `{ ref: name, index }`. A sequence that reads its own item at or past the one it is producing, a generator reading ahead included, gets `null` for it. `colorSourceCss` ends on functions that return each other too.

<!-- entry: fix behavior -->
