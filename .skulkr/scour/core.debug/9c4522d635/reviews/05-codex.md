## The FPS panel never reports a steady repaint rate below 1 Hz
- where: packages/core/src/debug/createDebugOverlayLayer.ts:51 (createDebugOverlayLayer)
- scenario: An on-demand canvas repaints every two seconds as external data arrives. Each paint evicts the previous timestamp and the panel always shows dashes for both FPS and frame interval. The documented repaint rate should settle at 0.50 FPS and 2000 ms.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: Fixed age window can retain only one sample
- confidence: sure

## A long layer label makes the start of the layer panel disappear
- where: packages/core/src/debug/overlayPanels.ts:95 (emitLayersPanel)
- scenario: On a 240 px canvas, a 40-character layer ID makes the panel wider than the canvas. Right anchoring places the entire left margin and the row's index and leading ID characters outside the viewport. A readable panel should preserve the row's beginning and accommodate the available width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Unclamped right-anchored panel width
- confidence: sure

## The frame panel can cover the layer panel when both are enabled
- where: packages/core/src/debug/createDebugOverlayLayer.ts:89 (buildDebugOverlayCommands)
- scenario: With both panels enabled on a narrow canvas, a long layer ID widens both panels. They start at the same height and extend into each other, so the later frame panel darkens the layer rows and paints text over them. Both diagnostics should remain legible together.
- evidence: read
- severity: low
- fix: packages/core/src/debug/overlayPanels.ts
- size: function
- cause: Independent panel placement without collision handling
- confidence: sure

## Cached scene layers lose their per-node diagnostics after the first paint
- where: packages/core/src/debug/useDebugSink.ts:85 (beginDebugFrame)
- scenario: Turn on bounds, origins, or IDs on a layered SceneCanvas whose scene-layer commands are memoized. The initial layer build records node diagnostics, but a repaint requested with unchanged scene-layer dependencies clears those records and reuses the drawing commands without running the recorder. The nodes still paint while their diagnostics disappear. Hovering a new highlight can likewise repaint without collecting the highlighted node's bounds.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts, packages/core/src/core/layers/render.ts
- size: design
- cause: Per-paint clearing with recording confined to command construction
- confidence: sure

## A synchronous paint during commit can use the previous highlight
- where: packages/core/src/debug/useDebugSink.ts:50 (useDebugSink)
- scenario: Update the inspector highlight from A to B in a commit where a descendant layout effect requests a synchronous Canvas paint. Canvas has published the new paint inputs from insertion effects, but the parent Canvas layout effect has yet to update the shared recording config. That paint outlines A while the committed prop requests B.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Highlight is committed later than the paint inputs
- confidence: sure

## Editing a highlight list in place makes the sink and overlay disagree
- where: packages/core/src/debug/createDebugSink.ts:33 (createDebugSink)
- scenario: A standalone sink and overlay share a DebugFlags object with a caller-owned string array containing A as its highlight. Change the array's first entry to B, begin another frame, and record bounds for both nodes. The sink still records only A while the overlay reads B, so neither node is outlined. Both readers should use the same selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Highlight membership cached by array identity
- confidence: sure

## Inspector overrides can violate the hook's inferred return type
- where: packages/core/src/debug/override.ts:26 (useDebugOverride)
- scenario: A caller passes false and uses the inferred false return type to select its disabled branch. After setOverride({ bounds: true }), the hook actually returns a config object and the branch changes despite the declared type allowing only false. An inline literal config can similarly infer a true flag that an override sets to false.
- evidence: read
- severity: low
- fix:
- size: design
- cause: Cast preserves the input type across replacement
- confidence: sure

## Drawing debug text leaves a global font hold after teardown
- where: packages/core/src/debug/overlayPanels.ts:22 (debugText)
- scenario: Use a canvas with no existing enrollment for the debug font and enable the layers panel, then disable debugging or unmount the canvas. The initial debug text draw registers the family explicitly and drops the returned release callback. The font registry retains the debug enrollment, and the family remains eligible for dynamic atlas service after the overlay is gone.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugOverlayLayer.ts, packages/core/src/debug/useDebugSink.ts
- size: design
- cause: Font enrollment acquired without an owner
- confidence: sure

## Toggling an unrelated diagnostic erases the last viewport gesture
- where: packages/core/src/debug/useDebugSink.ts:38 (useDebugSink)
- scenario: With viewport debugging enabled, pan the canvas, then use the inspector to enable the layers panel. The new flags recreate the sink, resetting its viewport record to null. The previous-viewport outline and readout disappear until the next gesture even though viewport debugging stayed enabled and the record is documented to survive until replaced.
- evidence: read
- severity: low
- fix: packages/core/src/debug/createDebugSink.ts
- size: function
- cause: Whole-sink replacement on any non-highlight config change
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

<!-- done: 9 findings, files read: 12 -->
