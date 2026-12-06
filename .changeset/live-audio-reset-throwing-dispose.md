---
"@weasel-js/diagram": patch
---

A live audio runner's `reset` leaves a fresh, playable graph when a node's dispose hook throws; the error still reaches the caller.

<!-- entry: fix -->
