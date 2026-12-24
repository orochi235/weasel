---
'@weasel-js/diagram': patch
---

`outlineFromD` and a drawn mark's path data are refused when every segment ends where it starts, since they draw nothing.

<!-- entry: fix -->
