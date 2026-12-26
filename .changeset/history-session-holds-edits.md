---
'@weasel-js/history': major
'@weasel-js/core': major
---

`HistorySession.holdsEdits()` says whether a discard now would have edits to take back.

It is true once the open session has recorded an edit, an undo or redo among them, and false once it is ended or
discarded. A hand-built `HistorySession`, such as a wrapper around one, has to answer it too:

```ts
const wrapped: HistorySession = { discard, end, isOpen, holdsEdits: () => inner.holdsEdits() };
```

<!-- entry: breaking api -->
