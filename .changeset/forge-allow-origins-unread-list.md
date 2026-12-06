---
'@weasel-js/forge': patch
---

The dev server warns when it cannot read a shell config's `capture.allowOrigins` list at all, as with `[…].concat(extra)`, rather than dropping it silently.

<!-- entry: fix -->
