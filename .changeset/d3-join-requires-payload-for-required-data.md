---
'@weasel-js/d3': minor
---

`d3Bind(...).join()` no longer type-checks without `.payload()` on a scene whose node data has a required field, since an entering mark's data would be `{}`.

`D3Binding` gains a fourth type parameter, `TPayloadMapped`, which `.payload()` sets to `true`; a scene whose data `{}` satisfies still joins without it.

<!-- entry: fix api -->
