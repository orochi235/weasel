---
'@weasel-js/plot': minor
---

`PlotView` can show a chart scene its host owns, so a data panel's edits and the canvas's share one undo history that survives the view unmounting.

Build the scene with `createPlotScene(data)`, pass it as `scene` in place of `data`, and commit the host's edits with `replacePlotData(scene, plotRootsIn(scene)[0], next, { label })`. A view mounted again at another size or theme redraws the chart for it, and undo keeps working.

```tsx
const [scene] = useState(() => createPlotScene(data));
<PlotView scene={scene} />
<PlotDataPanel data={spec} onChange={(next, label) => replacePlotData(scene, rootId, next, { label })} />
```

<!-- entry: new api -->
