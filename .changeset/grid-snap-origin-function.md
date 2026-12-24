---
"@weasel-js/guides": minor
"@weasel-js/core": minor
---

`gridSnapSource`'s `origin` can be a function of the snap request, for a grid that starts somewhere else depending on where the subject is.

```ts
gridSnapSource({ spacing: 20, origin: (q) => cornerOfSheetUnder(q.pointer) });
```

A snap request now carries `pointer`, where the pointer is before snapping.

<!-- entry: new api -->
