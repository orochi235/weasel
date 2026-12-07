---
'@weasel-js/labkit': patch
---

`<HostActions>` follows the element its `hostRef` holds: actions on a host swapped in, or attached after mount, join the camera only when it is the camera's own element and otherwise get a dispatcher of their own.

<!-- entry: fix -->
