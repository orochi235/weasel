---
"@weasel-js/path-tools": minor
---

Release Compound Path splits each selected path into one path per subpath, as one undo step.

`releaseCompoundAction` (id `releaseCompound`, Shift+|) is in `pathCommandsPreset`, so `pathsPreset` and
`pathToolsPreset` carry it. The pieces take the path's place in the stack and its paint, each with the
per-anchor stroke widths and colors of its own anchors, and are selected.

<!-- entry: rank=5 new api -->
