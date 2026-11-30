---
'@weasel-js/labkit': minor
---

`<LensRegion>` declares what a lens over part of a trial shows: DOM content drawn again, a bare core scene, or any canvas's pixels.

`@weasel-js/labkit/loupe` exports the sources behind it, each a `LensSource` that any lens host, `<LensOverlay>` or `<LiteLoupe>`, draws through:

| Source | Shows |
| --- | --- |
| `createStackSource({ stack, mode })` | a `<CanvasStack>`'s layers re-run at the lens's camera (`vector`), or its presented pixels (`pixel`) |
| `createRenderSource(content)`, `domLensContent` | React content portaled into each lens inside its owner's tree, mounted with `<RenderSourcePortals>` |
| `createSceneSource({ spec })` | a `@weasel-js/core` scene through a zoomed view |
| `createPixelSource({ source })` | any canvas's pixels, with `capture()` for Difference and the pixel grid |

`LensSource` gains an optional `sample(client)`, the color the eyedropper picks; `sampleOf(source)` answers `null` for a source without one. `createLensRegions` is the registry a `<Lab>` provides as `LensRegionsContext`, `useLensRegion(ref, sources)` registers an element in it, and `createRoutedSource(regions, kind, fallback)` hands each lens the source of the innermost region under its reticle.

```tsx
<LensRegion render={({ view }) => <Card view={view} />}>
  <Card view={IDENTITY} />
</LensRegion>
<LensRegion source={canvasSource}>
  <canvas ref={canvasRef} />
</LensRegion>
```

A `<CanvasStack>` inside a lab registers itself, so a lens over it re-runs its layers with no declaration. Beside `render` or `sceneView`, `source` is what the eyedropper samples.

<!-- entry: rank=10 new api -->
