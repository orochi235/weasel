---
'@weasel-js/storage': patch
---

A record cache's `close` sends a write made while it is closing, and resolves once that write has landed.

<!-- entry: fix behavior -->
