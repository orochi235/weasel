---
'@weasel-js/routing': major
'@weasel-js/core': major
---

A dispatch record says which pass ranked each candidate and, when no walk ran, why

Each `RankedCandidate` carries `pass`: `'all'` with no keymap open, else `'keymap'` for the innermost keymap's own bindings and `'outside'` for the fresh ranking after the keymap passes the input on, each pass ranking from `first`. A record whose candidates went unwalked carries `skipped`: `'in-flight'` when a gesture in flight took the input, `'keymap'` when an open keymap settled it. A record built by hand needs `pass` on each ranked candidate:

```ts
{ candidate, placedBy: { step: 'first' }, walk: { kind: 'fired' } }              // before
{ candidate, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'fired' } } // after
```

<!-- entry: breaking fix api -->
