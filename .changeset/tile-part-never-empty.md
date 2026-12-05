---
'@weasel-js/core': patch
---

A tile baked in parts is never cut below a texel a side, so a tiled layer with a small `tilePx` no longer hands its draw a part with no width or height, which also threw off the cost it measures for the next part.

<!-- entry: fix -->
