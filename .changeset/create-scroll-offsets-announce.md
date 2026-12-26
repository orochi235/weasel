---
"@weasel-js/core": minor
---

`createScrollOffsets` takes an optional `announce` that runs its subscribers' notice, at once by default.

```ts
const scroll = createScrollOffsets((emit) => queueMicrotask(emit));
```

<!-- entry: api -->
