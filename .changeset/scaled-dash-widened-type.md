---
"@weasel-js/paint": major
"@weasel-js/core": major
---

`scaledDash` returns `ScaledDash<T>`: every field of the stroke it was given, with `dash` typed `number[]` and `dashOffset` typed `number`.

A literal-typed preset no longer types its scaled copy as the original literals, so a scaled `{ dashOffset: 2 }` cannot be assigned back to an offset-2 type. Code that held the result as `T` for a `T` with literal or tuple `dash` or `dashOffset` types takes `ScaledDash<T>`, which `@weasel-js/paint` and `@weasel-js/core` export:

```ts
const scaled: ScaledDash<typeof preset> = scaledDash(preset, 3);
```

A `Stroke` still scales to a type assignable to `Stroke`.

<!-- entry: breaking api fix -->
