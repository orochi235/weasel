---
"@weasel-js/hud": patch
---

A loupe given both `views` and `source` shows only the source layers that the canvas or panel under it paints.

They are matched by id and drawn in that view's order, and an `interactive` lens picks only from them. For layers the canvas does not paint, pass `source` without `views`.

<!-- entry: fix behavior -->
