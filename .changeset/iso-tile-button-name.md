---
"@weasel-js/ui": major
---

An `IsoTile` with `onClick` must have a `name` or a `title`

This is a breaking type change: a pickable tile with neither was a button with no accessible name, and no longer typechecks.
`TileStacks` and `TileShelf` already name each tile, so only a standalone `IsoTile` has to change.

```tsx
// before
<IsoTile {...box} onClick={pick} />

// after
<IsoTile {...box} onClick={pick} name="Finding 12" />
```

<!-- entry: breaking fix -->
