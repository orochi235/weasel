---
'@weasel-js/core': major
---

`writtenBy` answers null for a batch holding an op with no name, and never applies that op itself

An unnamed op cannot be copied, so reading it would spend the real op's first apply. An unnamed op flagged `sessionOnly` is left out of the reading instead.

```ts
// Give an op writtenBy should read a name and register its factory:
scene.opRegistry.register('app.moveGuide', (args) => moveGuideOp(args));
```

<!-- entry: fix breaking -->
