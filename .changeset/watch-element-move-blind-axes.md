---
'@weasel-js/react': patch
---

`watchElementMove` reports a box under 4 pixels wide or tall changing size, and small moves inside a container that is scaled up.

<!-- entry: fix -->
