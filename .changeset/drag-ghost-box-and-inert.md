---
'@weasel-js/ui': patch
---

`DragGhost` sizes its box `border-box`, so a ghost handed a row's width matches the row's edges rather than adding its padding, and is `inert`, so a control copied into it never takes focus. Its story starts a drag on a primary press only.

<!-- entry: fix -->
