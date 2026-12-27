---
"@weasel-js/forge": major
---

The control for a tuple prop with optional or rest elements lets you add and remove entries within the lengths its type allows.

`ArgShape`'s array variant takes `min` and `max` in place of `length`. A story whose own argType gave a length says both:

```ts
// before
type: { name: 'array', value: { name: 'number' }, length: 2 }
// after
type: { name: 'array', value: { name: 'number' }, min: 2, max: 2 }
```

Leave `max` out for a list that is open above.

<!-- entry: breaking fix -->
