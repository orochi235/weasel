---
'@weasel-js/labkit': major
---

`TrialLoupe`, `CanvasLoupe`, `DomLoupe`, `SceneLoupe` and `SourceLoupe` are gone: declare what a lens shows with `<LensRegion>`, or mount `<LiteLoupe>`.

Inside a lab, the lab's own lens already shows every trial, so a trial mounts no magnifier. A `<CanvasStack>` declares itself; wrap anything else in a `<LensRegion>` from `@weasel-js/labkit/loupe` with the prop the painter took. Outside a lab, `<LiteLoupe>` from `@weasel-js/labkit/loupe/lite` is one hover lens, with the hover loupe's options (`factor`, `diameter`, `shape`, `place`, `hollow`, `peekKey`, `onLens`, `onColorChange`) and a `LensSource` for what it shows. Their prop types (`TrialLoupeProps` and the four painters') go with them, and so do `LoupeOptions`' and `ResolvedLoupe`'s `render`, `sceneView` and `source` fields, which nothing read; `useLoupe` and `UseLoupeOptions` drop their type parameters with them.

| Removed | In a lab | Outside a lab |
| --- | --- | --- |
| `<TrialLoupe>` or `<CanvasLoupe>` in a `<CanvasStack>` | nothing; `<LensRegion mode="pixel">` for pixels | `<LiteLoupe>` |
| `<TrialLoupe render>`, `<DomLoupe>` | `<LensRegion render>` | — |
| `<TrialLoupe sceneView>`, `<SceneLoupe>` | `<LensRegion sceneView>` | — |
| `<TrialLoupe source>`, `<SourceLoupe>` | `<LensRegion source>` | `<LiteLoupe source={createPixelSource({ source })}>` |

```tsx
// before
<TrialLoupe diameter={220} render={({ view }) => <Card view={view} />}>
  <Card view={IDENTITY} />
</TrialLoupe>
// after
<LensRegion render={({ view }) => <Card view={view} />}>
  <Card view={IDENTITY} />
</LensRegion>
```

The lab's lens passes the wheel through to what lies beneath it, so the wheel no longer changes a trial lens's factor; its rim zoom and the zoom keys do. `<LiteLoupe>` still zooms on the wheel. A lens's size and factor belong to the lens, not the region.

<!-- entry: rank=20 breaking api -->
