---
"@weasel-js/diagram": patch
---

A live audio runner's `reset` leaves a fresh, playable graph when a node's dispose hook throws on the old one; the hook's error still reaches the caller.

<!-- entry: fix -->
