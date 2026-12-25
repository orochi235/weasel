---
'@weasel-js/prefs': major
'@weasel-js/prefs-editor': patch
---

A plain action whose id holds a colon no longer makes the part before the colon read as a live action

`deadActionPaths` and `dissolve` take the actions themselves rather than a set of keys, and an action names the id
its variant key belongs to in a new `id` field, since a colon in a key no longer says it. `useEditorActions` fills
`id` in from the registry; a host passing its own variant entries sets it.

```ts
// before
deadActionPaths(root, new Set(actions.map((a) => a.key)), join);
// after
deadActionPaths(root, [{ key: 'align:left', id: 'align' }, { key: 'tools:select' }], join);
```

<!-- entry: breaking fix api -->
