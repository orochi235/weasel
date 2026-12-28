---
'@weasel-js/labkit': minor
---

`useKeptValues` sets a value and hears one change, and gives every component in a scope the same object

`set` keeps a value whether or not one was kept, and `subscribe` hears any writer's change to one name. Because the object is one per scope, it can key what the components of a trial share:

```ts
const kept = useKeptValues();
useEffect(() => kept?.subscribe('drafts', () => redraw(kept.read('drafts'))), [kept]);
kept?.set('drafts', []);
```

<!-- entry: api new -->
