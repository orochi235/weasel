---
"@weasel-js/diagram": patch
---

A live audio runner reports itself paused when a source's stop hook throws during `pause`; the hook's error still reaches the caller.

<!-- entry: fix -->
