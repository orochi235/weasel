---
'@weasel-js/ui': minor
---

`ItemList`'s `onSelectRange` also receives the row the range is held from, as a second argument

A selection whose Shift+click ranges from the last id it was set to, as `useSelection` does, can put that row last, so a click and the keys range from one end:

```tsx
onSelectRange={(ids, anchor) => selection.set([...ids.filter((id) => id !== anchor), anchor])}
```

A handler taking only `ids` still fits; code that calls an `onSelectRange` it was handed must now pass the anchor too.

<!-- entry: api -->
