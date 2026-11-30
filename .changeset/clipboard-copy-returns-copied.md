---
'@weasel-js/core': major
'@weasel-js/editing': major
---

A clipboard dep's `copy` returns whether it copied anything, and Cut deletes only when it returns `true`.

A clipboard written by hand rather than through `useClipboard` or `useClipboardOps` returns the answer:

```ts
const clipboard: ClipboardDep = {
  copy: (ids) => { const items = take(ids ?? selected()); held = items; return items.length > 0; },
  paste, isEmpty,
};
```

<!-- entry: breaking api -->
