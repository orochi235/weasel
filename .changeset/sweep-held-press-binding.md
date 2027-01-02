---
"@weasel-js/core": minor
"@weasel-js/routing": major
---

Sweep bindings accept drag and pointer-down gestures.

This is a breaking type change. If you share a binding descriptor with a sweep, type it as a `DragSpec` or `PointerDownSpec` so that it describes a held press the sweep can follow. `SweepSpec` and `SweepBinding` name the types `SweepOptions.binding` takes.

<!-- entry: breaking fix -->
