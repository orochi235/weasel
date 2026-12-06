---
"@weasel-js/diagram": patch
---

A live audio runner's `play` resolves quietly when a `pause`, `reset` or later `play` overtook it and the engine's unlock then fails.

<!-- entry: fix -->
