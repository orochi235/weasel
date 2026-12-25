---
"@weasel-js/path-tools": patch
---

A broken constraint link between paths on the same parallax layer draws its mark and dashed line on that layer as the camera pans and zooms, not offset from the paths.

`BrokenConstraintLink.referenceNode` is now always set, to the link's first node.

<!-- entry: fix visual -->
