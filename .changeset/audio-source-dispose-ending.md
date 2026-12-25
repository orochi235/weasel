---
"@weasel-js/audio": patch
---

Disposing a graph source node also stops and disconnects a node it had told to stop later.

Nothing stays scheduled or wired after `dispose`, even on a suspended context.

<!-- entry: fix -->
