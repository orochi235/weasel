## A custom fit that follows shown poses stays stale during a drag
- where: packages/minimap/src/useFitView.ts:27 (useFitView)
- scenario: A detached minimap uses a stable custom fit callback that delegates to `computeFitView(scene, dims, 'live', descriptor)` and adjusts the result to leave extra room. A drag publishes an override or a container scrolls. The callback receives the live scene but only the literal `'live'` policy subscribes to these changes, so the old camera is reused even on an unrelated rerender with the same inputs. The fit should follow the poses the callback reads.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts if custom fit invalidation is made explicit in the policy
- size: function
- cause: custom fit excluded from live invalidation
- confidence: sure

## Live fit leaves a path-only override outside the minimap frame
- where: packages/minimap/src/minimapMath.ts:96 (sceneLeafBounds)
- scenario: Use the plain mark from the culling case in `packages/core/src/canvas/overridePath.test.ts`, with its stored pose at x=1000 and a path-only override drawn at x=0–50. A live minimap refits on the override publish but still frames x=1000, because a mark without dependencies skips the shown path. It should frame the visible path.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: path lookup gated only on dependencies
- confidence: sure

## Document fit reads transient override paths on derived marks
- where: packages/minimap/src/minimapMath.ts:92 (sceneLeafBounds)
- scenario: Give a derived mark a transient path override while leaving its stored pose and dependencies in place, then mount or resize a minimap with `fit="scene"`. The bounds lookup sees the override first because `sceneDerivedPathOf` still receives the live scene. Its pose callback also receives the shown node. The fit can frame the transient path instead of the authored result, even though the subsequent clip traversal uses `documentOf(scene)`. The document fit should read authored geometry throughout.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: document wrapper applied only to clip traversal
- confidence: sure

## Fit measures a computed path before the mark's own rotation
- where: packages/minimap/src/minimapMath.ts:97 (sceneLeafBounds)
- scenario: A root mark derives a wide horizontal path inside its pose box and has a 90-degree pose rotation. The scene painter applies the mark's own frame, making the path tall and narrow. The fit takes the raw path bounds, so a wide, short minimap can zoom in until the painted ends are clipped. It should fit the bounds after the same pose frame the painter applies.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: computed path measured before its paint transform
- confidence: sure

## Removing or disabling a detached marker leaves its held drag writing to the old source
- where: packages/minimap/src/markers.ts:48 (detachedMarkerAt)
- scenario: Begin dragging an interactive marker for a second pane, then hide that pane's marker or set its `interactive` prop to false while the pointer is held. The next move still pans the old pane. The grab captures the original source writer, and the latest marker list is consulted only for new hits. The old grab should stop writing when its marker is removed or made noninteractive.
- evidence: read
- severity: low
- fix: packages/minimap/src/useMinimapInput.ts
- size: function
- cause: held marker grab never revalidates its owner
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/markers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts
<!-- done: 5 findings, files read: 7 -->
