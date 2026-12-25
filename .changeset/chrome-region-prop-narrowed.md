---
'@weasel-js/labkit': major
---

A chrome region renderer's `region` prop accepts only the regions whose items it can draw, so a status readout can no longer be drawn as a toolbar command.

`<ToolbarRegion>` takes `'toolbar' | 'header'`, `<StatusRegion>` `'status' | 'footer'`, `<SidebarRegion>` and `<SidebarPanes>` `'sidebar' | 'aside'`, and `<PaletteRegion>` `'palette'`. Code passing any other string no longer typechecks:

```tsx
<ToolbarRegion region="status" … />   // now a type error: use <StatusRegion region="status">
```

<!-- entry: breaking fix -->
