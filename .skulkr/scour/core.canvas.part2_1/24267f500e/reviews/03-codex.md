# `core.canvas.part2_1`

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup, followed by user-visible correctness.  
**Source** Supplied frozen snapshot. Git metadata was unavailable for independent SHA verification.

| Pass | New | Cumulative |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## `CANVAS-SHAPE-ROOT-BUILTIN-EVICTION` — An independent registry can remove a built-in from every scene

**Location** `packages/core/src/canvas/nodeShapeRegistry.ts:124`  
**Severity** Medium

**Behavior.** Replacing a built-in painter in a registry created with `createNodeShapes({ parent: null })` can make that painter disappear from unrelated canvases. Disposing the replacement leaves the built-in missing.

**Evidence.** Registration uses `parent === null` to decide whether the registry owns the shared `builtins` and `fallback` arrays. Any parentless registry therefore qualifies. With `replace: true`, lines 125–130 splice the displaced painter from the shared array and release it. The replacement goes into the independent registry’s own tier, and its disposer removes only that registration. Every registry’s evaluation order reads the now-modified shared arrays at line 174. Replacing `kit:rect-fallback` this way leaves ordinary rectangles in unrelated scenes without their fallback painter.

## `CANVAS-LOD-NONE-DESCENDANT-PICK` — An invisible group can leave its children selectable

**Location** `packages/core/src/canvas/lod/lodWalk.ts:48`  
**Severity** Medium

**Behavior.** A group painter with a ladder that declares a `none` rung and omits `children` can vanish at low zoom while its children still respond to selection at their authored positions.

**Evidence.** `resolve` records `skip: true` only for an explicit `children: 'skip'`. Lines 66–69 also prefer a painter’s declaration of `none` over the built-in declaration, so the same mismatch can occur through a node’s own thresholds. The render walk exits immediately on `none` in `buildSceneTree.ts:253`, before visiting children. The pick walk skips the group itself at `pickWalk.ts:251`, but rejects its descendants only if `collapsedAbove` finds an ancestor with `skip: true`.

## `CANVAS-REACH-REGION-CLIP-OVERLAP` — A marquee can select a node where none of its paint is visible

**Location** `packages/core/src/canvas/pickReach.ts:46`  
**Severity** Medium

**Behavior.** A marquee can select a partially clipped node even when the only part of the node inside the marquee is clipped away.

**Evidence.** `reaches` first checks the authored node against the query and then checks the clip separately. The area query’s `clipAdmits` in `deps/hitTestArea.ts:150` requires the clip to intersect the node’s bounds and the marquee’s bounds, independently. For a clip with two disjoint islands, one island can intersect the node outside the marquee while the other intersects the marquee outside the node. All checks pass even though the marquee covers no visible part of the node. The combined-clip check at `pickReach.ts:55` only intersects ancestor clips with each other, so it does not enforce a shared overlap with the node and the marquee.

## Files read

- `packages/core/src/canvas/pickReach.ts`
- `packages/core/src/canvas/lod/lodBox.ts`
- `packages/core/src/canvas/lod/lodState.ts`
- `packages/core/src/canvas/overlayRoleStrokes.ts`
- `packages/core/src/canvas/overChildren.ts`
- `packages/core/src/canvas/pickIndex/scenePickIndex.ts`
- `packages/core/src/canvas/pasteOnPages.ts`
- `packages/core/src/canvas/paintOverrides.ts`
- `packages/core/src/canvas/mountedCanvases.ts`
- `packages/core/src/canvas/lod/lodWalk.ts`
- `packages/core/src/canvas/pasteShape.ts`
- `packages/core/src/canvas/paintedCursorLayer.ts`
- `packages/core/src/canvas/pbt.fixture.ts`
- `packages/core/src/canvas/nodeOutline.ts`
- `packages/core/src/canvas/nodeShapeTypes.ts`
- `packages/core/src/canvas/pathOverlay.ts`
- `packages/core/src/canvas/pickIndex/pickIndexFixture.ts`
- `packages/core/src/canvas/ownClip.ts`
- `packages/core/src/canvas/lod/ladder.ts`
- `packages/core/src/canvas/paintStandIns.ts`
- `packages/core/src/canvas/pickIndex/nodeBroadBox.ts`
- `packages/core/src/canvas/layerSlots.ts`
- `packages/core/src/canvas/nodeShapeRegistry.ts`
- `packages/core/src/canvas/paintCull.ts`

<!-- done: 3 findings, files read: 24 -->
