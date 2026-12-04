---
'@weasel-js/editing': patch
---

Resizing a selection that still lists a deleted node resizes what is left as it would alone, so a lone rotated node keeps to its own handle instead of scaling as an unturned box.

<!-- entry: rank=-5 fix -->
