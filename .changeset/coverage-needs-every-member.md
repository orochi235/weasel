---
'@weasel-js/registry': major
---

A `Coverage` table over a union needs a rule for every field of every member, and `CoverageByKind` one for each kind a member's `kind` names

A table that named only one member's fields, or a kind whose member has a union `kind` or shares its kind with another, typechecked with fields missing; it now fails until the rule is added. `FieldOf<T>`, `FieldValue<T, K>` and `KindFields<U, K>` name the pieces, for a helper generic over a member of a union:

```ts
lossesOf<KindFields<SvgNode, 'path'>>(NODE_COVERAGE.path, node);
```

<!-- entry: breaking fix api -->
