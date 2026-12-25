---
"@weasel-js/core": major
"@weasel-js/editing": patch
---

`InsertExtras` accepts only the kinds `InsertExtrasByKind` declares, each with its own fields, so an insert of an undeclared kind or a kit kind missing its geometry is a type error.

The open `{ kind: string; [extra: string]: unknown }` branch is gone. Declare a kind of your own before passing it to the `insert` dep:

```ts
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}
```

Every variant may carry `minSize` and `style` (`InsertExtrasCommon`). `InsertStyle` now lives in `@weasel-js/core`; `@weasel-js/editing` still exports it.

<!-- entry: rank=5 breaking -->
