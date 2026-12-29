## A missing insert factory removes a preset tool's working secondary binding
- where: packages/core/src/canvas/SceneCanvas/toolRegistry.ts:108 (insertsNothing)
- scenario: A preset supplies its own tool with a drag binding that inserts a kind this scene does not build and a key binding that runs an available action. Filtering discards the key binding before deciding to omit the entire tool, so the user loses the working interaction too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability check considers only insert bindings
- confidence: sure

## A disabled build-offered tool can make SceneCanvas throw during its initial render
- where: packages/core/src/canvas/SceneCanvas/useCanvasTools.ts:136 (seedOf)
- scenario: A preset build offers an extra tool named "stamp" in its build result, outside its preset-owned tool map. A caller selects it using defaultTools and defaultActiveTool, then uses the documented tools={{stamp: false}} patch to omit it. seedOf passes "stamp" through because it checks only core built-ins and presetOwnTools, and useTools throws because the resolved registry lacks "stamp".
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seed validation omits build-offered tools
- confidence: sure

## A custom painter's content bounds can stay stale after a plain pan
- where: packages/core/src/canvas/SceneCanvas/useContentBounds.ts:87 (cameraKey)
- scenario: A custom scene drawOne uses the supplied view to skip drawing a node once it leaves the viewport. Read content bounds for viewBounds="content", then pan at the same zoom on a scene without parallax. paintsOwnIn uses the painter's command count to decide if the node contributes, but the bounds cache reuses the old count at the new camera position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete camera cache key for custom painters
- confidence: sure

## A contribution's dependency override loses precedence when the earlier contribution is rebuilt
- where: packages/core/src/canvas/SceneCanvas/useContributionRoles.ts:82 (useKeyedInstall)
- scenario: Two ambient contributions provide the same dep, with B after A. Initially B's registration is on top. Re-render with a new deps object for A and the same object for B, keeping their order. A is torn down and registered on top of B. The same ordered contributions now resolve A's source, and remounting resolves B again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incremental dep registration changes stack order
- confidence: sure

## A full action override loses inherited settings after a temporary mute
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:155 (isStale)
- scenario: A canvas supplies a full descriptor for an existing action, overriding its label and invoker while inheriting its settings. Another user of the same registry temporarily mutes the id. Since list() omits muted actions, the resolver replaces the merge with the standalone descriptor. When the mute is released, the standalone descriptor is live and isStale accepts it, leaving the default settings missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merge base discovery depends on unmuted listing
- confidence: sure

## A canvas override keeps the old inherited action when an outer registration shadows it
- where: packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:158 (isStale)
- scenario: An outer provider registers an action and a nested canvas overrides only its label. The outer provider later mounts another registration for the same id with a different invoker, keeping its original registration mounted. The canvas continues to invoke the original implementation because heldAt accepts the shadowed base and the local merge still tops the canvas's list. Mounting the canvas after the new outer registration would inherit the new invoker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadowed registrations count as current merge bases
- confidence: sure

## Preview ghosts drop displayed data overrides during pose-only gestures
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:35 (ghostOf)
- scenario: Use scene.overrides to show a different fill for a node and then drag the node using the move action, whose preview supplies pose. resolvePreviews falls back to stored data, and ghostOf passes the stored node directly to the painter. The displayed fill disappears for the drag and returns when committed paint resumes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored-data fallback bypasses presentation data
- confidence: sure

## Preview and departure ghosts escape the clip of a surviving group
- where: packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:67 (batchesOf)
- scenario: Drag a child inside an entered clipped frame across its edge, or remove a partially clipped child with an exit transition. The ghost tree starts at the child, and the hooks carry ancestor copies and inherited paint but omit ancestor clips. The drag or departure exposes ink beyond the frame that ordinary scene paint clips away.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts, packages/core/src/canvas/ghostTree.ts
- size: design
- cause: detached ghost roots lose ancestor clip context
- confidence: sure

## A departing child can jump to its local coordinates when its parent is removed before the first ghost draw
- where: packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:117 (useDepartureGhostLayer)
- scenario: In a scene with composed poses, remove a child of a translated frame, then remove the frame in a second edit before the next paint, such as two batches in one event handler. The child's exit pose is relative to the frame. The first ghost draw finds the parent gone and the placement cache empty, so it draws that local pose as a world pose.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts
- size: design
- cause: last parent frame is captured only on drawing
- confidence: likely

## Group chrome measures mixed-parallax children in the group's plane
- where: packages/core/src/canvas/SceneCanvas/useChromeBoxes.ts:57 (useChromeBoxes)
- scenario: Put a child on a parallax layer under a group on a regular scene layer and pan. The painter places the child in its own layer's plane, but drawnBoundsOf measures members using their adapter world poses and boxed applies only the group's plane to the aggregate. The selected group's bounds miss the child's drawn position.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawnBounds.ts
- size: function
- cause: aggregate box applies a single layer plane
- confidence: sure

## A replacement view handle can draw its predecessor before React commits the replacement
- where: packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:25 (useAddedViews)
- scenario: After an imperative addView has mounted a view, call addView again with the same id and a different aim. Immediately call draw or content on the returned replacement handle in the same event handler. Its owner token is already current, but the registry still holds the mounted predecessor, so the new handle returns the old view's drawing or content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: view ownership advances before registration
- confidence: sure

## Replacing the live scene republishes the old scene's gesture onto the new scene
- where: packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts:43 (useCanvasDispatcher)
- scenario: Start moving an item and replace the scene prop with another live scene holding the same item ids, such as a new revision of the document. Keep the canvas mounted and the tool selected. The dispatcher retains its in-flight handle, and publishPreviews immediately reads that handle when it installs on the new scene. The replacement gets the old scene's proposed pose even before another pointer move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene change reuses in-flight dispatcher state
- confidence: sure

## An external controlled camera change can be overwritten by the running animation
- where: packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts:77 (useCanvasCamera)
- scenario: A controlled canvas normally accepts animateView frames through onViewChange, and also lets a parent reset its view when a document changes. If the reset and the frame write land in the same React commit, runnerWroteRef marks the reset as the frame's answer. The animation keeps running and the next frame overwrites the reset instead of stopping on the external change.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared commit treated as proof of write ownership
- confidence: sure

## Edge pan stops replaying the pointer one camera update too soon at a controlled limit
- where: packages/core/src/canvas/SceneCanvas/useEdgePan.ts:131 (edgePan)
- scenario: Drag at the edge of a controlled canvas that accepts onViewChange into state, with a fixed edge-pan limit. The last accepted pan update reaches the limit, but repeat reads the previous controlled camera. Every subsequent frame clamps to the current camera and skips repeat, so the held gesture stays at the previous world position until another pointer event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer replay is keyed to the requested pan instead of the applied pan
- confidence: sure

## A custom hit test can select a node whose presentation override makes it fully transparent
- where: packages/core/src/canvas/SceneCanvas/usePointPick.ts:67 (usePointPick)
- scenario: Supply geometry.pickEvery to order overlapping shapes and use a scene override to fade the top one to alpha zero, without supplying an alphaFor prop. The default walk checks the scene override, but the custom branch only checks the optional alpha callback, which useScenePicking omits in this configuration. The invisible node can take the hit from the painted node below it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useScenePicking.ts
- size: function
- cause: custom alpha gate lacks the scene-override fallback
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

<!-- done: 15 findings, files read: 26 -->
