---
'@weasel-js/path-tools': major
'@weasel-js/geom': minor
---

Knead keeps a path's per-anchor widths and colors as it adds anchors, each added one blending those of its neighbors

`kneadPathTracked(path, opts)` answers `kneadPath`'s result with where each of its points came from, for `anchorDataPatch`.

<!-- entry: fix api -->
