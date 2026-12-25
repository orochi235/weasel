---
"@weasel-js/diagram": patch
---

A live audio runner's `reset` publishes its fresh run and `playing: false` together, so a subscriber never sees the new, stopped graph reported as playing.

<!-- entry: fix -->
