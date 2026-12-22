---
'@weasel-js/core': major
'@weasel-js/hud': patch
---

The eyedropper, the loupe, `renderLayersToPixels`, and `commandRasterizer` draw a custom shader where the canvas does.

They draw through `renderCommands`'s new `window` (`RasterWindow`), a part of a frame at its own pixel ratio. A `LayerSamplePlan` and a `LayerRasterPlan` hold their commands and `view` in CSS pixels, with `window` in place of `screen`:

```ts
// was: session.renderCommands(plan.commands, plan, { screen: plan.screen, view: plan.view })
session.renderCommands(plan.commands, plan, { window: plan.window, view: plan.view });
```

<!-- entry: breaking fix api visual -->
