---
'@weasel-js/gestures': patch
---

`parseRoute` reads `[rect :initial]` as the `rect` tool's phase, as it reads `[rect:initial]`, rather than as a channel named `"rect "` that no tool has.

<!-- entry: fix -->
