---
"@weasel-js/audio": patch
---

An insert chain refuses an effect whose input or output node a slot in any chain still holds, so one node can no longer sit in two slots under two wrappers.

The node is free again once its slot has left the graph, after the removal's fade. Code that wrapped one node twice now throws at the second `add`.

<!-- entry: fix -->
