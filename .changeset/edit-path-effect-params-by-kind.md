---
"@weasel-js/path-tools": major
---

`EditPathEffectParams` takes, when it names a `kind`, only that kind's settings, so a binding that would silently change nothing, such as `{ kind: 'repeatAlong', steps: 8 }`, no longer typechecks.

It is now a union discriminated by `kind`; one naming no `kind` still takes every kind's settings, for a mixed selection. The settings each kind takes are exported as `PathEffectKindParams<K>`.

```ts
// Before: accepted, and did nothing.
const p: EditPathEffectParams = { kind: 'repeatAlong', steps: 8 };
// Now: name the kind whose field it is, or no kind.
const q: EditPathEffectParams = { kind: 'tween', steps: 8 };
```

<!-- entry: breaking fix api -->
