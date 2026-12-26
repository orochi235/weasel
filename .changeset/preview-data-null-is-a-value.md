---
'@weasel-js/routing': major
'@weasel-js/core': major
---

`previewData` answers `undefined` for no preview data, and `null` is previewed as data the gesture leaves null

**Breaking:** an `OngoingHandle.previewData` (and a `GesturePreviewSource.previewData`) that returned `null` to mean "nothing to preview here" now previews the node with null data. Return `undefined` instead. Every handle in weasel's own packages has been changed; `previewPose`'s `null` keeps its meaning. A transform follower that clears a node's data to `null` now shows it cleared while the drag is in flight, as its commit leaves it.

<!-- entry: breaking fix -->
