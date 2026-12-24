---
"@weasel-js/plot": minor
---

Deleting a chart's mark takes what it stands for out of the chart's data, with `commitPlotDelete`.

```ts
createDeleteAction({ commit: commitPlotDelete });
```

A slice, series, task, link, or point leaves the spec, several at once as one undo step, and a mark that stands for no data, such as an axis line, stays. `plotDeletes` gives the edits without writing them, and a chart kind's `PlotEditor` answers for its own marks with `remove`.

<!-- entry: fix api new -->
