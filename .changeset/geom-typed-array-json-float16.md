---
'@weasel-js/geom': major
---

`tagTypedArrays` and `typedArrayReplacer` tag a `Float16Array` as `f16`, and `reviveTypedArrays` reads it back as a `Float16Array`.

`TypedArrayTag` gains `'f16'`, so a `switch` over it that lists every tag needs a case for it, and `TYPED_ARRAY_CONSTRUCTORS.f16` is there only where the platform has a `Float16Array`:

```ts
const ctor = TYPED_ARRAY_CONSTRUCTORS[tag]; // may be undefined for 'f16'
```

<!-- entry: breaking fix data api -->
