---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

On a canvas whose clipboard paste is off, an SVG copied from a weasel canvas pastes as a picture instead of landing nothing; the raw weasel JSON flavors still land nothing there.

A content handler's predicate `match` is handed the arrival's `IngestCtx` as a second argument, and none when `couldClaim` asks whether it could claim an item.

<!-- entry: fix api -->
