---
'@weasel-js/editing': major
---

An insert move that is refused or throws leaves the drag at its last accepted frame

A move whose frame is dropped, or whose behavior throws, no longer leaves the container site, the start, the snap, or the end's landing where the failed move put them: the next move carries the whole distance from the last accepted frame, a release at the point of a move that threw shapes it again and aborts if it throws again, and the end's snap landing survives a dropped frame.

<!-- entry: fix -->
