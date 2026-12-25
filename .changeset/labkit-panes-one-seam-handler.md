---
'@weasel-js/labkit': patch
---

`SidebarPanes`' seams move as dragged in every stack: beside a filling section, over a custom-drawn pane, and with no `heights` or `onHeightChange` given.

A seam keeps every height one movement changes, opens a folded section only when the seam moved is one of its own, and stores a custom-drawn pane's height like a titled section's. Omit `heights` and the stack keeps them itself.

<!-- entry: fix -->
