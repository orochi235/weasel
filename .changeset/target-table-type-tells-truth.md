---
'@weasel-js/animator': major
---

`createTargetTable` types `shown` as the array it really makes.

Asking for `TargetTable<Float32Array>` without passing `shown: Float32Array` no longer compiles.

`TargetTableOptions<S>` requires `shown` for any `S` but the default `Float64Array`, and shares the rest as the new `TargetTableBase`:

```ts
const table = createTargetTable({ axes: 2, shown: Float32Array }); // TargetTable<Float32Array>
```

`TargetTableOptions` is a type rather than an interface now, so an `interface` of your own that extends it has to extend `TargetTableBase` instead.

<!-- entry: fix breaking api -->
