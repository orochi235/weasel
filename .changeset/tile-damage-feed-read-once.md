---
'@weasel-js/core': patch
---

A canvas reads each tiled layer's `damage` feed once a frame and hands its boxes to every tiled layer given that feed, so a feed shared by two layers no longer gives every edit to whichever draws first. Two canvases need a feed each.

<!-- entry: fix -->
