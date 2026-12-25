---
"@weasel-js/core": patch
---

The pick and cursor HUDs count a pointer over the canvas as on it where a `clientToWorld` override maps nothing, rather than reporting it off-canvas.

<!-- entry: fix -->
