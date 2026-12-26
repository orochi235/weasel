---
"@weasel-js/renderer": major
---

`lastFrameStats().drawCalls` and its spans count only the draws the GPU was given, leaving out a WebGPU draw declined for a refused shader or pipeline.

`GpuDevice.draw` now returns whether it issued the draw. A device of your own implementing `GpuDevice` returns `true` where it draws and `false` where it declines:

```ts
draw(state, geometry, count, firstIndex, instances): boolean {
  if (count === 0) return false;
  // …issue the draw
  return true;
}
```

<!-- entry: fix breaking -->
