---
'@weasel-js/plot': major
---

`foldPlotText` takes whether the text editor wrote, so closing one that did not never undoes another edit.

Pass `onEnd`'s second argument, ahead of `commit`. `foldPlotText` and `usePlotTextEdit` no longer take a `measure`:

```ts
onEnd: (id, wrote) => foldPlotText(scene, id, wrote, commit)
```

<!-- entry: breaking fix -->
