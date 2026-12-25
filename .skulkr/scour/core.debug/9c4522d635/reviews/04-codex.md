## The layer and frame panels overlap on narrow canvases
- where: packages/core/src/debug/overlayPanels.ts:87 (emitLayersPanel)
- scenario: Enable layers and fps together on a 320 px embedded canvas with a layer named selection-overlay. Both panels start at y=8, and their combined widths exceed the available width. The frame panel paints over the layer list, obscuring it instead of leaving both readouts legible.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/createDebugOverlayLayer.ts
- size: function
- cause: independent panel placement on the same row
- confidence: sure

## Mutating a highlight list leaves bounds filtering on the previous IDs
- where: packages/core/src/debug/createDebugSink.ts:32 (isHighlighted)
- scenario: A caller gives createDebugSink and createDebugOverlayLayer the same config with a mutable string array containing a hovered node ID. The caller changes the array entry to a second ID and records the next frame with bounds and ids off. The overlay reads the new ID, but the sink only records the old ID, so neither node is outlined.
- evidence: read
- severity: low
- size: function
- cause: highlight membership cached by array identity
- confidence: sure

## The FPS panel cannot show a repaint rate of one frame per second or slower
- where: packages/core/src/debug/createDebugOverlayLayer.ts:51 (createDebugOverlayLayer)
- scenario: An on-demand canvas is repainted every two seconds by a live status feed. Every paint drops the preceding stamp before building the panel, leaving both rate and interval blank indefinitely. A regularly repainting canvas should show the measured 0.5 fps and 2000 ms interval.
- evidence: read
- severity: low
- size: function
- cause: fixed age cutoff discards every interval on slow surfaces
- confidence: sure

## Inspector overrides stay on an old URL configuration after navigation
- where: packages/core/src/debug/override.ts:26 (useDebugOverride)
- scenario: A mounted SceneCanvas inherits ?debug=bounds and the inspector adds a highlight. A client-side navigation changes the search to ?debug=origins and rerenders the same canvas with the same undefined debug prop and inspector state. The memo retains bounds and misses origins. Without the inspector override, useDebugSink resolves the current search on that render.
- evidence: read
- severity: low
- size: function
- cause: memo dependencies omit the URL input
- confidence: sure

## The override hook declares that disabled debug remains false after activation
- where: packages/core/src/debug/override.ts:26 (useDebugOverride)
- scenario: SceneCanvas with debug={false} can receive an inspector override that enables bounds. The hook then returns a DebugFlags object where its inferred return type for the false input promises the literal false. A typed caller that narrows flags from this result cannot access the enabled config through the advertised type.
- evidence: read
- severity: low
- size: design
- cause: generic cast narrows the merged output to the original input
- confidence: sure

## Files read

packages/core/src/debug/createDebugOverlayLayer.ts
packages/core/src/debug/createDebugSink.ts
packages/core/src/debug/defaultTheme.ts
packages/core/src/debug/features.ts
packages/core/src/debug/flag.ts
packages/core/src/debug/frameStats.ts
packages/core/src/debug/index.ts
packages/core/src/debug/overlayPanels.ts
packages/core/src/debug/override.ts
packages/core/src/debug/parseDebugFlags.ts
packages/core/src/debug/types.ts
packages/core/src/debug/useDebugSink.ts

<!-- done: 5 findings, files read: 12 -->
