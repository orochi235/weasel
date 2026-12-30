---
'@weasel-js/ui': minor
---

`PathPicker` shows where the reader is in a tree of places, and goes to any other.

```tsx
<PathPicker aria-label="Place" items={places} value={place} onChange={setPlace} />
```

An item's `parent` names the one it is in. Each name on the path goes there, and the last opens the whole tree as an indented list, with a `note` at the end of each row.

<!-- entry: rank=10 new api -->
