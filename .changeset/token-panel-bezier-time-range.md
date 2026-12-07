---
'@weasel-js/ui': patch
---

`TokenPanel` draws no curve for a `cubic-bezier()` whose time coordinates fall outside 0 to 1, and `inferTokenType` calls it a string. Overshooting outputs still draw.

<!-- entry: fix -->
