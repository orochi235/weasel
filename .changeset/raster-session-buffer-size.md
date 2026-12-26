---
"@weasel-js/core": minor
---

`RasterSession.bufferSize(width, height)` answers the largest render the session's context can draw.

It is the drawing buffer the context gives when asked for that frame: the size asked for where it fits, smaller on a
side the context caps, or a caller's `gl` buffer as it is. A frame larger than it can be drawn in parts through
`renderCommands`' `window`:

```ts
const limit = session.bufferSize(plan.width, plan.height);
const tile = session.renderCommands(plan.commands, { width: limit.width, height: limit.height }, {
  view: viewToMat3(plan.view), screen: plan.screen,
  window: { x, y, dims: { width: plan.width, height: plan.height, dpr: 1 } },
});
```

<!-- entry: api -->
