---
'@weasel-js/labkit': minor
---

`<LensOverlay container>` runs the lens overlay with no lab surface above it, over the element you name.

The lenses cover `container` and paint into a canvas of the overlay's own, sized to it at the display's density. Under a lab surface the prop is ignored, and the lenses cover the surface's container as before.

```tsx
<LensOverlay scene={scene} sources={sources} container={hostEl} />
```

<!-- entry: api -->
