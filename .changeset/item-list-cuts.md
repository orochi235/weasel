---
'@weasel-js/ui': minor
---

`ItemList` splits its rows into groups with cuts: bars between rows that drag gap to gap, move by key, and can carry a label.

`cuts` names each group by the id of its first row, so rows added or removed elsewhere leave the groups alone, and `onCutsChange` reports an edit once: a drag at its release, a key on a focused cut (the arrows, Home, End, Delete), or Mod+Enter on a row, which cuts above it. `cutLabel` draws text over a cut and names it, `renderGroup` heads each group, and `minGroup` (default 1) holds cuts apart. The drag is the action `list.cut.move` on the list's own dispatcher.

```tsx
<ItemList rows={rows} cuts={cuts} onCutsChange={setCuts} cutLabel={(g) => `Stage ${g.index + 1}`} />
```

<!-- entry: rank=10 new api visual -->
