---
'@weasel-js/geom': patch
---

`boundsOfPaths` skips a path that draws nothing rather than stretching the union out to (0, 0), and answers `null` when no path draws.

<!-- entry: fix -->
