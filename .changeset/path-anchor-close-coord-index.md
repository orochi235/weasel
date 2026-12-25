---
"@weasel-js/core": major
---

`PathAnchor` no longer has `closeCoordIndex`. Nothing read it but the unexported `translateAnchor`, which is gone; anchor edits go through `translateAnchorBy` on a decoded anchor set.

Code reading `anchor.closeCoordIndex` finds a closing curve's end the same way `enumerateAnchors` does: the closing curve's last coordinate pair in `coords`.

<!-- entry: breaking -->
