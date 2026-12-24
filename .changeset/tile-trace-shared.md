---
"@weasel-js/ui": minor
---

`useTileTrace` makes one trace for several tile charts, which keeps a key lit while any of their tiles is hovered or focused

Pass it to each `TileStacks` and `TileShelf` as `trace`, in place of sharing a `traced` state through `onTrace`:

```tsx
// before
const [traced, setTraced] = useState<string | null>(null);
<TileStacks {...stacks} traced={traced} onTrace={setTraced} />
<TileShelf {...shelf} traced={traced} onTrace={setTraced} />

// after
const trace = useTileTrace();
<TileStacks {...stacks} trace={trace} />
<TileShelf {...shelf} trace={trace} />
```

`traced` still shows a key set from outside the charts, and `onTrace` still hears each change.

<!-- entry: new api fix -->
