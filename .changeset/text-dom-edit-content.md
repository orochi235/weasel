---
'@weasel-js/text-dom': minor
---

`useTextEdit` reports the whole of what an edit holds with `onContent`, and takes it back with `writeContent`

```ts
const edit = useTextEdit({ ...opts, onContent: (id, read) => { last = read(); }, onEnd: (id, how) => {} });
edit.writeContent(last); // one step of the edit's own undo
```

`onEnd` is also told how the edit ended, `'commit'` or `'cancel'`.

<!-- entry: rank=5 api -->
