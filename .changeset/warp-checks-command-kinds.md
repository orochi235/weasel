---
'@weasel-js/path-tools': patch
---

A live warp no longer reopens on a path whose commands changed kind since it was made, so editing the warp cannot bring back a removed segment.

<!-- entry: fix -->
