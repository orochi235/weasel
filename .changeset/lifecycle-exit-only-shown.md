---
'@weasel-js/core': patch
---

A node `animateLifecycle` is removing keeps its own pose in the document until it goes. It leaves from exactly `exitTo`, even when it was already moving.

<!-- entry: fix -->
