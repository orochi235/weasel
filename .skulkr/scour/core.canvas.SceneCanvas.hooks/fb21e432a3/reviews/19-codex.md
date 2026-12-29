# core.canvas.SceneCanvas.part2_1

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 8 | 8 |

### SCENE-SELECTION-RESEED — Returning to a scene restores a cleared selection

**Severity** Low  
**Location** `packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts:57`

**Behavior.** Clear scene A’s initial selection, switch the mounted canvas to scene B, then switch back to A. The initial selection reappears.

**Evidence.** `useSeed` promises to seed once per scene, but `seeded.current` holds only the most recently visited scene. Visiting B replaces A in that ref. When A returns, its deliberately empty selection qualifies for another seed at line 62.

### SCENE-DISPATCHER-CROSS-SCENE-PREVIEW — A live scene swap carries an active preview into the replacement

**Severity** Medium  
**Location** `packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts:37`

**Behavior.** Switching documents during a drag can temporarily move or restyle a node in the replacement scene if it has the same ID as the dragged node.

**Evidence.** The dispatcher and its in-flight handles survive a `scene` change. The effect detaches the old scene’s preview publisher and attaches a new one to the same dispatcher. `publishPreviews` immediately publishes those handles’ proposals into the replacement scene, accepting a proposal when its ID exists there.

### SCENE-VIEW-REPLACEMENT-DRAW — A replacement view handle can draw the previous view

**Severity** Low  
**Location** `packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts:23`

**Behavior.** An imperative host that replaces a view by ID and draws through the returned handle before React commits can draw the previous view’s content and camera. The handle’s documented pre-mount result is empty.

**Evidence.** `addView` transfers the ownership token synchronously, then schedules the declaration update with `setViews`. The new handle passes the token check immediately, while its lookup at line 28 matches any currently mounted layer with that ID, including the one being replaced.

### SCENE-PREVIEW-ANCESTOR-CLIP — A dragged child paints outside its container

**Severity** Medium  
**Location** `packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts:134`

**Behavior.** Dragging a child in a clipped container can reveal the child outside that container for the duration of the gesture. The clip takes effect again when ordinary scene painting resumes.

**Evidence.** The layer draws each preview root directly. It reads surviving ancestors for inherited paint, hidden state, and copies, while the clip at lines 112–114 applies only to children inside the preview tree. A preview root whose clipping parent is outside that tree receives no ancestor clip. Ordinary scene painting carries ancestor clips into each child’s paint.

### SCENE-DEPARTURE-ANCESTOR-CLIP — Deleting a clipped child exposes it during its exit animation

**Severity** Low  
**Location** `packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts:125`

**Behavior.** Deleting a partly clipped child with an exit transition can make the previously clipped portion appear while the child fades out.

**Evidence.** The departure layer recovers the surviving parent’s frame and copies, then draws the removed root directly. The recursive clip code at lines 99–103 applies only to descendants within the removed subtree. The surviving parent’s clip is absent from the resulting ghost commands.

### SCENE-TOOL-MIXED-BINDINGS — An unavailable insert hides a tool’s usable bindings

**Severity** Medium  
**Location** `packages/core/src/canvas/SceneCanvas/toolRegistry.ts:103`

**Behavior.** A preset tool that binds both an insert and a usable action, such as selection, disappears entirely when the canvas lacks the insert factory.

**Evidence.** `insertsNothing` filters out every binding except `insert` before deciding whether to omit the tool. A tool with one unavailable insert and any number of usable non-insert bindings therefore returns `true`. The registry removes the whole tool at lines 73–78.

### SCENE-ACTION-SHADOWED-BASE — A partial override keeps calling a superseded outer action

**Severity** Medium  
**Location** `packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts:105`

**Behavior.** If a canvas overrides only an action’s label and an enclosing scope subsequently registers a replacement implementation for the same ID, the canvas can keep invoking the old implementation while both outer registrations are held.

**Evidence.** The canvas’s merged descriptor remains the nearest live registration, so the identity check passes. The base check also passes because `heldAt` accepts shadowed registrations. Consequently, the subscription skips reapplying the partial override even though removing its own merge would now reveal the newer outer implementation.

### SCENE-EDGE-PAN-REENABLE — Edge panning stays stopped until the next pointer move

**Severity** Low  
**Location** `packages/core/src/canvas/SceneCanvas/useEdgePan.ts:68`

**Behavior.** During an eligible drag with the pointer held at the edge, turning edge panning off and then back on after a frame has elapsed leaves the camera stationary until another input event pumps the dispatcher.

**Evidence.** A frame with `options === false` exits at line 121 without requesting another frame. Enabling the option updates the inputs read by `velocity`, but the hook only calls `pan.changed` when the dispatcher emits. The option change itself never restarts the stopped loop.

## Files read

- `packages/core/src/canvas/SceneCanvas/useCanvasSelection.ts`
- `packages/core/src/canvas/SceneCanvas/useContributionRoles.ts`
- `packages/core/src/canvas/SceneCanvas/useHeldModifiers.ts`
- `packages/core/src/canvas/SceneCanvas/useBestHit.ts`
- `packages/core/src/canvas/SceneCanvas/useBakedScene.ts`
- `packages/core/src/canvas/SceneCanvas/useBuiltinTools.ts`
- `packages/core/src/canvas/SceneCanvas/usePointPick.ts`
- `packages/core/src/canvas/SceneCanvas/useActionTunings.ts`
- `packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts`
- `packages/core/src/canvas/SceneCanvas/useSceneCanvasHandle.ts`
- `packages/core/src/canvas/SceneCanvas/useChromeAffordances.ts`
- `packages/core/src/canvas/SceneCanvas/useCanvasCamera.ts`
- `packages/core/src/canvas/SceneCanvas/usePresetTraits.ts`
- `packages/core/src/canvas/SceneCanvas/usePreviewGhostLayer.ts`
- `packages/core/src/canvas/SceneCanvas/toolRegistry.ts`
- `packages/core/src/canvas/SceneCanvas/useCanvasTools.ts`
- `packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts`
- `packages/core/src/canvas/SceneCanvas/useActionsPropResolver.ts`
- `packages/core/src/canvas/SceneCanvas/useMagnificationCheck.ts`
- `packages/core/src/canvas/SceneCanvas/useEdgePan.ts`
- `packages/core/src/canvas/SceneCanvas/useDispatcherOverlayLayer.ts`
- `packages/core/src/canvas/SceneCanvas/useNodeKinds.ts`
- `packages/core/src/canvas/SceneCanvas/useIgnoredProps.ts`
- `packages/core/src/canvas/SceneCanvas/toolProps.ts`
- `packages/core/src/canvas/SceneCanvas/useContentBounds.ts`

<!-- done: 8 findings, files read: 25 -->
