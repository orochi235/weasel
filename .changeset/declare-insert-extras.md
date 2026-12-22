---
'@weasel-js/core': major
'@weasel-js/text-tools': major
---

Insert factories receive the extras declared for their kind.

For each custom factory kind, augment `@weasel-js/core` with an `InsertExtrasByKind` entry keyed by the kind and containing the full extras type, including its `kind` field. This applies to canvas props and presets.

```ts
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    gem: { kind: 'gem'; members: readonly string[] };
  }
}
```

<!-- entry: breaking api -->
