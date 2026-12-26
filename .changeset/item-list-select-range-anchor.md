---
'@weasel-js/ui': minor
---

`ItemList`'s `onSelectRange` also receives the row the range is held from

A selection whose Shift+click ranges from the last id it was set to can put that row last, so a click and the keys range from one end:

```tsx
onSelectRange={(ids, anchor) => selection.set([...ids.filter((id) => id !== anchor), anchor])}
```

<!-- entry: api -->
