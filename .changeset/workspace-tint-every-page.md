---
'@weasel-js/core': minor
---

The workspace tint can leave every page of a document uncovered, not only the one its strips go by

`createWorkspaceTintLayer` takes `pages`, every page's world rect. Each is cut out of the tint, overlapping ones once, and each cut strip keeps the gradient it has around `page`, so a one-page document looks as it did.

```ts
createWorkspaceTintLayer({ registry, page: () => shown, pages: () => placedPages });
```

<!-- entry: api fix visual -->
