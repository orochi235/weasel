---
'@weasel-js/routing': patch
---

`routesForSpec` leaves out a route that would read back as a different binding, such as a click on kind `rating+shift`, which as a route reads as kind `rating` with Shift held.

<!-- entry: fix -->
