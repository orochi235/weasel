---
'@weasel-js/registry': major
---

A `lost` coverage rule can name the values its codec does carry, with `carries`

`FieldRule` and `KeyRule` take `carries` beside `unless`, with the same arguments. Neither kind of value is reported as lost. The coverage sweeps now fail a value `unless` excuses that changes the output, and one the codec `carries` that does not, so move a value the codec writes or reads from `unless` to `carries`:

```ts
// before: { lost: 'Outlines were dropped.', unless: (v) => v === 'rect' || v === 'note' }
outline: { lost: 'Outlines were dropped.', unless: (v) => v === 'rect', carries: (v) => v === 'note' }
```

`excuseOf(rule)` gives the two as one predicate, for code that reads a rule itself; `Excuse` is that predicate's type.

<!-- entry: breaking api -->
