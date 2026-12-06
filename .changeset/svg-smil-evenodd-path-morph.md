---
'@weasel-js/svg': patch
---

An imported SMIL animation of an `evenodd` path's `d` keeps its fill rule, so a hole cut by a same-winding contour stays open as it moves.

<!-- entry: fix visual -->
