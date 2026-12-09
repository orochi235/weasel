---
'@weasel-js/storage': patch
---

A record cache's `close` sends only the writes queued when it is called, whether or not a batch is already on its way; from then on `writable` reads false, and a write made while it closes changes memory but is never sent.

<!-- entry: fix behavior -->
