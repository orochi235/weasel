---
'@weasel-js/labkit': major
---

`SidebarPanes` reports a seam's drag one section at a time, so two panes resized in one drag both keep their heights.

`onHeightsChange(heights)` is replaced by `onHeightChange(id, height)`. Merge each report into your latest value:

```tsx
// before
<SidebarPanes heights={heights} onHeightsChange={setHeights} />
// after
<SidebarPanes heights={heights} onHeightChange={(id, h) => setHeights((prev) => ({ ...prev, [id]: h }))} />
```

<!-- entry: breaking fix -->
