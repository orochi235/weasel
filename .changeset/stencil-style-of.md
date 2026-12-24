---
"@weasel-js/diagram": minor
---

`stencilStyleOf` gives the style a stencil is inserted in, a pool's lane header style included, so a palette's ghost can preview the colors it lands in.

```tsx
<StencilGhost stencil={stencil} style={stencilStyleOf(stencil, { style, theme, containerStyle, laneStyles })} />
```

The options are the ones `useStencilInsert` takes.

<!-- entry: new api -->
