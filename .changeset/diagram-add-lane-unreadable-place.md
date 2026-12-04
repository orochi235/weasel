---
'@weasel-js/diagram': patch
---

`addLane` at an index whose lane's place in a flattened pool cannot be read adds nothing and returns null, rather than adding at the end.

<!-- entry: fix -->
