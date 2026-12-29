## Removed action override slots keep their prior descriptors alive
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:35 (useActionsPropResolver)
- scenario: Supply a complete custom action with a callback closing over an open document, then clear the actions prop when the document closes. The registration is released, but the canvas keeps the old callback and descriptor in its build cache. Repeating this with unique action ids grows the cache for the lifetime of the canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: build cache never evicts removed slots
- confidence: sure

## A new outer action can stay hidden under a merge based on the old action
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:159 (isStale)
- scenario: Register a command in an outer ActionsProvider and give a canvas in an inner InputScope a label-only override. Stack a temporary replacement command with a different invoker in the outer scope, keeping the original registration for when the replacement is released. The inner merge continues to invoke the original command because the original is still shadowed in reflection. It should use the live replacement while retaining the canvas label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadowed bases are treated as current
- confidence: sure

## Ghosts escape clipping when only a child is dragged
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:126 (usePreviewGhostLayer)
- scenario: Drag a child of a clipped frame across the frame edge. The preview tree starts at the child and applies ancestor copies, but supplies no ancestor clip to the paint walk. The out-of-frame portion shows throughout the drag and disappears when the move commits.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ghostTree.ts
- size: design
- cause: ghost roots omit ancestor clips
- confidence: sure

## A child fading after deletion escapes its surviving frame's clip
- where: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:128 (useDepartureGhostLayer)
- scenario: Enable exit transitions and delete a child which extends outside a clipped frame. The departing child retains the frame transform and any copies, but the ghost starts a new paint walk without the frame's clip. Previously clipped ink appears during the exit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ghostTree.ts
- size: design
- cause: departure snapshot carries frame and copies without clips
- confidence: sure

## A departing child jumps to its local coordinates if its parent leaves before the first paint
- where: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:117 (useDepartureGhostLayer)
- scenario: Delete a child of a translated frame, then delete its frame in a second scene write before the renderer paints, with exit glides enabled. The child has no placement in the draw-populated WeakMap and its local pose is used as world coordinates. Its glide should start where the frame placed it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts
- size: design
- cause: last parent frame is first captured at paint time
- confidence: sure

## An independent controlled camera update can be overwritten by the running animation
- where: packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts:77 (useCanvasCamera)
- scenario: A controlled host queues a camera jump from its own state in the same React batch as an animation frame callback, with the jump winning the state update. The frame flag classifies the resulting jump as an animation answer. The following animation frame can overwrite the new camera instead of the external jump interrupting the animation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one commit-wide flag attributes all view updates to the runner
- confidence: sure

## A controlled edge pan can stop one drag update short of its limit
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:131 (edgePan)
- scenario: Feed accepted view changes back through the controlled view prop and drag against a fixed edge-pan limit. The frame that reaches the limit repeats the move immediately against the old camera. Once React commits the new camera, the limit comparison skips repeating at the final position, leaving the drag preview short while the pointer stays still.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer replay precedes controlled camera adoption
- confidence: sure

## Custom picking keeps nodes faded out by scene overrides
- where: packages/core/src/canvas/SceneCanvas/usePointPick.ts:66 (usePointPick)
- scenario: Supply a geometry picker that returns a node on its shape, then fade that node to zero through a scene alpha override. With no alphaFor prop, the custom branch receives no alpha callback and returns the invisible node. The built-in walk reads the override directly and passes over the same node.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useScenePicking.ts
- size: line
- cause: custom branch depends on a gate omitted for the built-in fallback
- confidence: sure

## A gesture's previews cross into a replacement scene
- where: packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts:43 (useCanvasDispatcher)
- scenario: Start a move in one live scene and replace the scene prop with another document holding the same node id before pointerup. The dispatcher still holds the move handle. The new publishPreviews subscription immediately reads that handle and installs its pose on the replacement document. The document switch should end the outgoing gesture before any preview is published on the incoming document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview publication rebinds while in-flight handles survive
- confidence: sure

## Opting out of a build-offered active tool can throw on mount
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:136 (seedOf)
- scenario: A preset supplies a tool through its build result and a consumer names it in defaultTools and defaultActiveTool. A configuration toggle sets that tool to false in the tools patch before mount. The registry correctly omits it, but seedOf recognizes only built-ins and tools declared directly on presets. It forwards the omitted id to useTools, which throws for an active id missing from the registry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active seed validation omits the build-offered tool pool
- confidence: sure

## A partially usable tool disappears when its insert kind is unavailable
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:109 (insertsNothing)
- scenario: Supply a preset tool with an insert drag and a separate click binding to an inspection action. On a canvas without the insert kind's factory, the resolver filters down to the insert bindings and drops the entire tool, so its valid inspection action becomes unreachable from the tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filtering to insert bindings discards evidence of other reachable actions
- confidence: sure

## Content bounds include layers the canvas explicitly excludes
- where: packages/core/src/canvas/SceneCanvas/useContentBounds.ts:70 (useContentBounds)
- scenario: Place a reference image far outside the artwork on a visible scene layer and exclude it using SceneCanvas layerVisibility or layerOrder. Content bounds still include the reference because the content walk receives only the scene's layer visibility. A fit can shrink the visible artwork to frame the excluded image.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
- size: function
- cause: the content walk has no canvas layer gate
- confidence: sure

## A replacement view handle can draw the view it just replaced
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:25 (useAddedViews)
- scenario: Add a view, let it mount, then re-add its id with new bounds and immediately call content on the returned handle in the same event. The owner token changes synchronously while the view registry still holds the previous registration. The new handle reads and exports the previous view even though its contract says content is null until its view mounts.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx, packages/core/src/canvas/viewRegistry.tsx
- size: design
- cause: current add ownership is checked independently of committed registration identity
- confidence: sure

## Preview ghosts can show stale fields after a mid-gesture edit
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:36 (ghostOf)
- scenario: An ongoing action changes one data field through previewData and returns a copy of the starting data with that field changed. Another edit updates a different field before the gesture ends. The scene override publisher preserves the unrelated edit by overlaying only the fields changed by the handle. The ghost replaces that resolved data with the raw preview object, so the ghost can show the old field value while the rest of the scene sees the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ghost replaces merged shown data with a whole handle snapshot
- confidence: sure

## Edge pan replays pointer moves against a camera already clamped by viewBounds
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:134 (edgePan)
- scenario: Hold an auto-panning drag at the edge after the camera reaches a fixed viewport.viewBounds, with edgePan.limit omitted. Each frame compares the requested view before the camera's own clamp, then invokes the view setter and repeats the held pointer move even though the camera stays put. A stationary pointer keeps pumping the active action at frame rate and repeatedly calls onViewChange with the same view.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/useCanvasView.ts
- size: function
- cause: motion tested before the camera's own constraint
- confidence: sure

## Reordering ambient contributions leaves their dep precedence in the old order
- where: packages/core/src/canvas/SceneCanvas/useContributionRoles.ts:83 (useKeyedInstall)
- scenario: Mount a base ambient contribution and a caller override that provide the same dep, then swap their positions in the ambient array while reusing their contribution objects. A fresh mount with that order resolves the last contribution's source because the dep registry stacks newest first. The existing canvas retains its original winner since both keyed installations are kept in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyed dep installation reconciles membership without reconciling stack order
- confidence: sure

## Files read

packages/core/src/canvas/SceneCanvas/toolProps.ts
packages/core/src/canvas/SceneCanvas/toolRegistry.ts
packages/core/src/canvas/SceneCanvas/useActionTunings.ts
packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts
packages/core/src/canvas/SceneCanvas/useBakedScene.ts
packages/core/src/canvas/SceneCanvas/useBestHit.ts
packages/core/src/canvas/SceneCanvas/useBuiltinTools.ts
packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts
packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts
packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts
packages/core/src/canvas/SceneCanvas/useCanvasTools.ts
packages/core/src/canvas/SceneCanvas/useChromeAffordances.ts
packages/core/src/canvas/SceneCanvas/useChromeBoxes.ts
packages/core/src/canvas/SceneCanvas/useContentBounds.ts
packages/core/src/canvas/SceneCanvas/useContributionRoles.ts
packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useDispatcherOverlayLayer.ts
packages/core/src/canvas/SceneCanvas/useEdgePan.ts
packages/core/src/canvas/SceneCanvas/useHeldModifiers.ts
packages/core/src/canvas/SceneCanvas/useIgnoredProps.ts
packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts
packages/core/src/canvas/SceneCanvas/useNodeKinds.ts
packages/core/src/canvas/SceneCanvas/usePointPick.ts
packages/core/src/canvas/SceneCanvas/usePresetTraits.ts
packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts
packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts

<!-- done: 16 findings, files read: 26 -->
