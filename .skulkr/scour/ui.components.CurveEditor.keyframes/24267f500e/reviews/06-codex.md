## Step easings are drawn and hit-tested as ramps before they jump
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:22 (keyframeSegments)
- scenario: Draw keys from time 0/value 0 to time 1/value 1 with the later key's easing set to `{ steps: 1 }`. Playback holds 0 until time 1. The editor joins its samples at 15/16 and 1 with a diagonal, so a point on that ramp can select the segment where the curve never plays that value.
- evidence: read
- severity: medium
- size: function
- cause: linear joins between uniform samples across discontinuities
- confidence: sure

## Easing functions with noncanonical endpoints move the curve away from exact keys
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:34 (keyframeSegments)
- scenario: Supply the supported easing function `u => u * 0.8` to the key at time 1/value 1 after a key at time 0/value 0. The animator's exact-key lookup returns 1 at time 1, but the editor draws the curve only to 0.8 and draws the diamond separately at 1. With another key after it, the visible path also discards the next segment's first sample and joins across the boundary.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: function
- cause: sampled easing endpoints used in place of exact key values
- confidence: sure

## Unclipped keys and segments disappear from keyboard navigation while remaining visible
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:126 (keyMarks)
- scenario: With `clip={false}` and a zoomed time window, a key and segment just outside the window can still draw in the surrounding space and receive pointer hits. The key and any wholly outside segment have tabIndex -1 even though visible handles there keep their tab stops.
- evidence: read
- severity: medium
- size: line
- cause: tab exclusion ignores clip in keyMarks and segmentTargets
- confidence: sure

## A zero-width model range hides keys that the plot draws at its center
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:127 (keyMarks)
- scenario: Pass xRange [2, 2], clip enabled, and a key at time 1. Plot2D projects all x values to width/2 for a zero-span range. The sampled curve and handle positions use that projected x, but the key is hidden and cannot be hit because the key's clipping test compares its time with 2.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/keyframeCurve.ts
- size: function
- cause: model-range clipping disagrees with projected clipping on a collapsed axis
- confidence: sure

## The clip option cuts away vertically overshooting curves and stems
- where: packages/ui/src/components/CurveEditor/keyframeMarks.tsx:30 (PlotWidth)
- scenario: In a plot with yRange [0, 1], select a segment from value 0 to 1 with easing `{ bezier: [0.25, 5, 0.75, 5] }`. The handles remain visible above the plot, but enabling horizontal clipping also cuts the stems and curve off above y=-height, despite their x positions lying inside the window.
- evidence: read
- severity: low
- size: function
- cause: fixed vertical extent for a horizontal clip
- confidence: sure

## Keyboard nudges change invisible handle x values on zero-duration segments
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:153 (nudgedBezier)
- scenario: Select a bezier segment between keys at the same time and press Right on its focused handle. The handle stays at the same plot x, yet the easing changes and an edit is recorded. Dragging that handle horizontally preserves its x fraction under the same conditions. Moving one key away later reveals the hidden keyboard change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: keyboard path lacks the zero-time-span guard
- confidence: sure

## A clipped curve can still claim a press outside the visible time window
- where: packages/ui/src/components/CurveEditor/keyframeCurve.ts:69 (keyframeHitAt)
- scenario: Put a clipped layer with a flat segment crossing x=0 above another layer with a mark in the SVG's letterbox margin. Press the lower mark to the left of x=0, well away from the clip edge. The top layer's sampled but invisible curve claims the press because clip filters its keys and handles only.
- evidence: read
- severity: medium
- size: function
- cause: curve hit tests use unclipped segments
- confidence: sure

## Keyboard menus can be lost over a focused curved mark
- where: packages/ui/src/components/CurveEditor/layerDispatch.ts:48 (dispatchContextMenu)
- scenario: A custom layer renders a focusable U-shaped path with a hit test that claims points near the stroke. Press the menu key on that focused path. The editor sends the center of its bounding box, which can be far from the stroke, so the owning layer never receives onContextMenu. Pointer menus over the stroke work.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerTypes.ts, packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: design
- cause: focus routing still requires a hit at a synthesized pointer coordinate
- confidence: sure

## Removing a newly inserted anchor during its drag causes the editor to put it back
- where: packages/ui/src/components/CurveEditor/pointsPart.ts:65 (addedPoint)
- scenario: Press a curve to insert an anchor and start dragging it. Let the owner accept onInput, then remove the new anchor from value while the pointer is still down, retaining the original anchors. The overlay inserts the removed anchor into the draft at its old slot, and the next pointer movement sends it to the owner again. An accepted insertion that was subsequently deleted should end the drag of that anchor.
- evidence: read
- severity: medium
- size: design
- cause: an insertion awaiting writeback and an accepted insertion subsequently removed have the same fallback
- confidence: sure

## Undo of a declined edit can restore state the edit never changed
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:45 (useLayerHistory)
- scenario: With two custom layers, decline a committed edit on A by keeping its props unchanged. Update B from an independent control before pressing Undo. The recorded entry restores B's old state, even though neither layer accepted any changes from the editor action. Redo then replays B's out-of-band change as if it were the action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: the undo record compares whole snapshots from before the action and at undo time
- confidence: sure

## A declined edit drops the redo branch
- where: packages/ui/src/components/CurveEditor/useLayerHistory.ts:59 (record)
- scenario: Accept a keyframe edit, undo it, then let a second editor gesture reach onChange while the controlled owner rejects its proposed value. The curve remains in the undone state, but recordEntry has already dropped the redo entry for the first edit. Skipping unchanged entries when stepping cannot recover that branch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: design
- cause: history advances before observing whether the controlled edit took effect
- confidence: sure

## A release callback that throws can strand the layer's edit open
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:77 (useLayerGesture)
- scenario: A custom layer previews a drag and its onCommit throws while evaluating the final state. The runner has already cleared the active gesture and removed its listeners, but edit.commit is never reached and no cancel closes it. Later presses on that layer cannot open an edit, and its preview receives no terminal callback.
- evidence: read
- severity: medium
- size: function
- cause: release clears gesture ownership before computing the final state without protecting edit teardown
- confidence: sure

## A layer gesture cannot publish null as its next state
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:66 (useLayerGesture)
- scenario: A typed custom layer uses a point-or-null state and returns null from onMove when dragging its point into a delete zone. The move is discarded because null is the routing runner's skip sentinel. A release at a fresh position in that zone also falls back to edit.now(), leaving the point present.
- evidence: read
- severity: medium
- size: function
- cause: the skip sentinel is also a valid layer state
- confidence: sure

## Modifier-only updates hand gestures stale pointer modifiers
- where: packages/ui/src/components/CurveEditor/useLayerGesture.ts:54 (place)
- scenario: Drag a snapping keyframe near a snap target, stop moving the mouse, then press Alt. Routing resends the last pointer position with Alt in ctx.modifiers, but the PointerEvent still has altKey false. The built-in key gesture reads that stale altKey, so the point stays snapped through a stationary release in the previewed position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: redispatched modifier state and raw pointer event can disagree
- confidence: sure

## A controlled refresh can stop a handle drag from updating
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:169 (withHandleAt)
- scenario: Use the onChange-only layer protocol. Start dragging a bezier handle, then add another key through the owner while the drag is in flight, keeping the selected segment and its two keys. The owner has drag=null because it never received the draft. The whole-state edit switches to the refreshed props and the next move returns those props unchanged because withHandleAt requires an existing handle drag. The original segment is still trackable, but the handle stops following the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: function
- cause: handle drag can only advance from transient state that an owner refresh may replace
- confidence: sure

## Coalescing curve ops under one key can lose undo for a second curve
- where: packages/ui/src/components/CurveEditor/setCurveOp.ts:42 (createSetCurveOp)
- scenario: Use a single history and adapter for curves A and B, enable a coalescing window, and apply successive setCurve ops for A and B with the same grouping key. Both writes happen, but history pairs the first inverse with the last forward op. Undo restores A only and leaves B edited even though both writes are now one history entry.
- evidence: read
- severity: medium
- size: line
- cause: coalescing identity omits the curve id
- confidence: sure

## Bezier handles can display control points different from the ones the easing uses
- where: packages/ui/src/components/CurveEditor/keyframeEdits.ts:38 (bezierOf)
- scenario: Load a key with easing `{ bezier: [-0.2, 0.25, 1.2, 0.75] }` and select its segment. The supported easing resolver clamps the x fractions to 0 and 1 for playback and for rendering the curve. The editor draws and hit-tests handles at -0.2 and 1.2, so clipping to that segment's time window can hide both handles even though the effective handles are at the edges.
- evidence: read
- severity: medium
- size: function
- cause: handle geometry uses raw control points instead of the resolver's effective points
- confidence: sure

## Closed layer edits can retain an unbounded chain of removed layers
- where: packages/ui/src/components/CurveEditor/layerHost.ts:22 (openLayer)
- scenario: In a long-lived editor, mount a replacement layer alongside the previous layer, edit the replacement, then unmount the previous layer. Repeat. The replacement's entry keeps the closed edit's onCommit closure, which captures a snapshot keyed by both entries. Each previous entry can retain its predecessor the same way. Evicting old undo steps does not release this chain.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/CustomLayer.tsx
- size: function
- cause: the entry retains per-edit commit callbacks after edits end
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/keyframeCurve.ts
packages/ui/src/components/CurveEditor/keyframeEdits.ts
packages/ui/src/components/CurveEditor/keyframeMarks.tsx
packages/ui/src/components/CurveEditor/layerCtx.ts
packages/ui/src/components/CurveEditor/layerDispatch.ts
packages/ui/src/components/CurveEditor/layerHost.ts
packages/ui/src/components/CurveEditor/layerMarks.ts
packages/ui/src/components/CurveEditor/layerTypes.ts
packages/ui/src/components/CurveEditor/pointsPart.ts
packages/ui/src/components/CurveEditor/presets.ts
packages/ui/src/components/CurveEditor/setCurveOp.ts
packages/ui/src/components/CurveEditor/useLayerGesture.ts
packages/ui/src/components/CurveEditor/useLayerHistory.ts
packages/ui/src/components/CurveEditor/useLayerPresses.ts

<!-- done: 18 findings, files read: 14 -->
