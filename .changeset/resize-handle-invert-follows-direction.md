---
'@weasel-js/ui': major
---

A vertical ResizeHandle drags and steps the right way in a right-to-left row: `invert` now means the pane is after the handle along the row, in either direction.

The handle reads its own inline direction and mirrors the drag and the arrow keys under `rtl`, following a direction change after mount. A caller that corrected for direction itself, such as `invert={!rtl}` for a trailing pane or `invert={rtl}` for a leading one, now drags backwards in a right-to-left row: pass `invert` for a pane after the handle and nothing for one before it.

```tsx
// Before
<ResizeHandle invert={!rtl} {...size} />
// After
<ResizeHandle invert {...size} />
```

<!-- entry: rank=5 breaking fix behavior -->
