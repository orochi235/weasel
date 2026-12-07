---
'@weasel-js/labkit': patch
---

A lab's history slot and a trial's history hooks render on a server, where `renderToString` used to throw for want of a server snapshot.

<!-- entry: fix -->
