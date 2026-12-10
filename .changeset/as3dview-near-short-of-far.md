---
'@weasel-js/labkit': patch
---

`as3DView` gives a stored orbit view whose `near` is not short of its `far` the default clip distances, so reopening it draws and picks normally.

<!-- entry: fix -->
