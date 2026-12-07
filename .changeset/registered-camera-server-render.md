---
'@weasel-js/labkit': patch
---

`useRegisteredCamera` renders on the server, answering `null`, rather than throwing for want of a server snapshot.

<!-- entry: fix -->
