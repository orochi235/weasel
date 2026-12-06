---
'@weasel-js/geom': patch
---

`boundsOfPath` leaves out a move that starts no drawn segment, so a trailing or isolated move no longer stretches a path's bounds, and `boundsOfPaths` skips a path of moves alone.

<!-- entry: fix -->
