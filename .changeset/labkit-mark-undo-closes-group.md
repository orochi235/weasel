---
'@weasel-js/labkit': patch
---

An undo or redo run straight on a target's scene ends the open restyle, so the next write under the same coalesce key is a step of its own.

<!-- entry: fix -->
