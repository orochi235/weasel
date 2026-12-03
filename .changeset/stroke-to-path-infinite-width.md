---
'@weasel-js/stroke': patch
---

`strokeToPath` answers an empty path for a stroke of infinite width, as the canvas draws nothing for one, rather than marker heads of infinite size.

<!-- entry: fix -->
