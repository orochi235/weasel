---
"@weasel-js/diagram": patch
---

A disposed live audio runner publishes `playing: false` and lets go of its subscribers, even when a node's dispose hook throws; `subscribe` on it registers nothing.

<!-- entry: fix -->
