---
"@weasel-js/ui": minor
---

`ItemList`'s `onSelectRange` also reports the range's anchor, as a second argument.

A selection that ranges a later Shift-click from the last id of one set elsewhere, as `useSelection` does, should put the anchor last:

```ts
onSelectRange={(ids, anchor) => selection.set([...ids.filter((id) => id !== anchor), anchor])}
```

A handler taking only `ids` still fits; code that calls an `onSelectRange` it was handed must now pass the anchor too.

<!-- entry: api -->
