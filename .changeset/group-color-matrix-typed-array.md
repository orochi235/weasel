---
"@weasel-js/renderer": major
"@weasel-js/core": major
---

A group's `colorMatrix` takes a `Float32Array`, such as an edited `IDENTITY_COLOR_MATRIX.slice()`, as well as a number array.

`GroupDrawCommand.colorMatrix` and a layer group's `colorMatrix` are now `Float32Array | readonly number[]`. Code that builds them needs no change. Code that reads one from a command it walks and relies on a mutable `number[]` copies it first:

```ts
const m = Array.from(cmd.colorMatrix ?? []);
```

<!-- entry: fix breaking api -->
