---
"@weasel-js/audio": patch
---

Disposing a graph source node stops and disconnects a node it had told to stop later, so nothing stays scheduled or wired after `dispose`, even on a suspended context.

<!-- entry: fix -->
