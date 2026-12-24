---
"@weasel-js/tiles": minor
---

`TileStream` takes an `onChange` option, called once its counts settle after an update, a load, or `dispose`.

It runs at the end of each `update`, after each load that lands, fails, or is released, and on `dispose`.

<!-- entry: api -->
