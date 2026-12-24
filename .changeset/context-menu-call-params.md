---
"@weasel-js/ui": minor
---

`useContextMenu`'s handler takes params per call, so one hook can open a menu on any of several targets and tell its items which.

```tsx
const { ref, onContextMenu } = useContextMenu('rowMenu');
<div onContextMenu={(e) => onContextMenu(e, { id: row.id })} />
```

A call's params go over the hook's own `params`.

<!-- entry: api -->
