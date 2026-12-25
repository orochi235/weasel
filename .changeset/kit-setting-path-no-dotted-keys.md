---
'@weasel-js/react': major
---

`KitSettingPath` no longer offers a path for a settings key that holds a dot, which `get` could never read.

The type narrowed: a key such as `'editor.snap'`, at any depth, has no path, since its path would read as another leaf's. A store typed with one no longer accepts `get('editor.snap')`; nest the setting instead.

```ts
// before: typed, but get answered undefined
interface Mine { 'editor.snap': boolean }
// after
interface Mine { editor: { snap: boolean } }
store.get('editor.snap');
```

<!-- entry: breaking fix -->
