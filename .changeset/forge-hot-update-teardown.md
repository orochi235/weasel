---
"@weasel-js/forge": major
---

The generated workshop releases its hot-update listeners when Vite disposes it.

If you mount your own workshop, call the `dispose()` returned by `followEdits` before unmounting. Custom `HotEvents` adapters must provide `off(event, listener)` to remove the callback registered by `on`.

<!-- entry: breaking fix -->
