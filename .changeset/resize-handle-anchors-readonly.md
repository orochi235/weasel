---
"@weasel-js/core": major
---

`ResizeHandleAnchor` and `CornerAnchor` mark every field `readonly`, matching the frozen `RESIZE_HANDLE_ANCHORS` table a write to which throws.

Code that wrote to an entry, or to its `anchor`, now fails to compile; copy it first (`{ ...entry.anchor }`), as `cornerResizeHandles` does.

```ts
const anchor = { ...RESIZE_HANDLE_ANCHORS[0]!.anchor, x: 'free' as const };
```

<!-- entry: fix breaking -->
