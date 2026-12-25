---
'@weasel-js/labkit': major
---

`<LensRegion>` refuses `render` and `sceneView` together, where it used to drop `render` without a word.

`LensRegionProps` is now a type alias over a union, so an interface can no longer `extends` it; intersect it instead. Pick one renderer:

```tsx
// Before: render was ignored
<LensRegion sceneView={scene} render={draw} />
// After
<LensRegion sceneView={scene} />
```

<!-- entry: breaking fix -->
