---
'@weasel-js/plot': minor
---

An xychart whose values stand under 2 device pixels apart draws as a summary of them, at a cost that does not grow with every mark.

Values are binned along the category axis. Each bin shows a band from its least value to its greatest, so a lone spike still shows, and their mean: solid for bars, a line for a line series. The title, the axes and a selected mark stay. A press lands on the chart, and the drag handles are off until you zoom in. The chart's data and its saved document are unchanged.

`PlotView` does this already, and pans and zooms such a chart, and only such a chart, so its marks and their drag handles can be reached: zoom in (Cmd+wheel, a pinch, Cmd+=) until they draw again, and Cmd+0 shows the whole chart, which the view never zooms out or pans past. A host that draws `plotSpecs` on a canvas of its own calls `registerPlotShape` once, and draws every mark without it; `plotSummarizes(root)` says whether a chart summarizes shown whole, so the host can turn on its own view navigation for it:

```ts
useEffect(() => registerPlotShape({ scene }), [scene]);
const zoomable = plotSummarizes(scene.get(rootId), { pixelRatio: devicePixelRatio });
```

<!-- entry: rank=5 new api behavior visual perf -->
