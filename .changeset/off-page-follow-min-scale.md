---
"@weasel-js/diagram": minor
---

Following an off-page tag can zoom out as far as a large page needs, with `minScale` on `createDiagramOffPageContribution` and `createFollowOffPageAction`.

```ts
createDiagramOffPageContribution({ minScale: 0 });
```

Unset, it stays at the default smallest zoom of 0.1.

<!-- entry: fix api -->
