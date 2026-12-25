---
"@weasel-js/path-tools": major
---

`ConstrainAnchorsParams` takes a `length` only with `kind: 'length'`, so a binding such as `{ kind: 'horizontal', length: 40 }`, whose length was silently dropped, no longer typechecks.

It is now a type alias for a union rather than an interface, so code that extended it as an interface declares its own type instead.

```ts
const held: ConstrainAnchorsParams = { kind: 'length', length: 40 };
const level: ConstrainAnchorsParams = { kind: 'horizontal' };
```

<!-- entry: breaking fix api -->
