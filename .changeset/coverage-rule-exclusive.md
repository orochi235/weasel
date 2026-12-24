---
'@weasel-js/registry': major
---

A coverage `FieldRule` or `KeyRule` is either `inert` or `lost`; one that is both no longer typechecks.

Keep `inert` where the format has no use for the value, and `lost` where dropping it should be reported:

```ts
// before: { inert: 'never drawn', lost: 'Padding was dropped.' }
pad: { lost: 'Padding was dropped.' }
```

Both variants now carry the other's keys as optional `never`, so tell them apart by value (`rule.lost !== undefined`) rather than with `'lost' in rule`.

<!-- entry: breaking fix -->
