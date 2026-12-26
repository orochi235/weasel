---
'@weasel-js/tiles': major
---

`TileStream.waiting` counts a wanted tile whose load failed until a later update asks for it again, as its doc says.

A reader that tests `waiting` for zero to decide the stream has settled, such as `streamScene`'s `stats()`, now sees
a failed tile as still wanted.

<!-- entry: fix -->
