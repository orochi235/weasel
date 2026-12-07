---
'@weasel-js/routing': patch
---

A drag-threshold action whose `start` cancels the dispatcher, opens a fresh drag on the same pointer, and then throws ends only its own drag, leaving the fresh one in flight.

<!-- entry: fix -->
