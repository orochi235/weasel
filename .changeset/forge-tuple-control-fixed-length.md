---
'@weasel-js/forge': minor
---

The control for a fixed-length tuple prop keeps its length: its dialog no longer adds or removes entries. `ArgShape`'s array variant takes an optional `length` for this, which a story's own argType can give too.

```ts
argTypes: { bounds: { type: { name: 'array', value: { name: 'number' }, length: 2 } } }
```

<!-- entry: fix api -->
