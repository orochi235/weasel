---
"@weasel-js/audio": patch
---

`createBusGraph` refuses half a timer pair before it wires anything, so a caught `TypeError` leaves no nodes connected in the context.

<!-- entry: fix -->
