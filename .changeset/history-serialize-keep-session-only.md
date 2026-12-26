---
'@weasel-js/history': minor
---

`History.serialize({ keepSessionOnly: true })` keeps the named `sessionOnly` ops, for a history put back in the same session.

A saved document still leaves them out by default; a nameless one is left out either way.

```ts
const stack = history.serialize({ keepSessionOnly: true });
```

<!-- entry: api -->
