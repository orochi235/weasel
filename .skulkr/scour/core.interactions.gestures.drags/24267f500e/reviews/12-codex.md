## Reusing a pointer sample object moves the recorded press point
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (useDragGesture start)
- scenario: A raw pointer adapter keeps one mutable DragGesturePoint, passes it to start, then updates its coordinates before passing it to move. Both ctx.start and ctx.current now report the move, so a distance-from-press threshold never activates. The press point should retain its original coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: borrowed mutable press point
- confidence: sure

## An initializer can reopen a drag after the hook has unmounted
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:120 (useDragGesture start)
- scenario: A scratch initializer synchronously unmounts its owner, for example through flushSync when opening the gesture also closes its containing overlay. The effect cleanup runs before start installs its state. When the initializer returns, start installs a live gesture and calls the start callbacks on the unmounted owner. The retained controller stays live with no cleanup left to cancel it.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/gestures/dragRect/dragRect.ts, packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
- size: function
- cause: mount status checked before invoking consumer code
- confidence: sure

## Move behavior types allow clearing the live pose maps they document as read-only inputs
- where: packages/core/src/interactions/gestures/contexts.ts:81 (GestureContext.origin and current)
- scenario: A move behavior filters the start poses down to its own subset with ctx.origin.delete(id). This typechecks even though the context says behaviors shape the gesture through their returns. The action shares that map with later behaviors, so they lose those start poses and cannot read the starting geometry of all dragged IDs.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/commit/index.ts, packages/editing/src/actions/clone/behaviors.ts
- size: design
- cause: callback context exposes internal writable maps
- confidence: sure

## Drag coordinates are wrong on a rotated surface
- where: packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts:21 (dragPointOf)
- scenario: With a 100 × 100 canvas rotated 90 degrees and no view, its local top-left appears at the client bounding box's top-right. dragPointOf maps that point to about (100, 0) instead of (0, 0), and motion along one canvas axis is reported along the other. contentBoxOf and clientToWorld invert bounding-box scale and the view, with no inverse for the surface's rotation.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/clientToCanvas.ts
- size: design
- cause: axis-aligned conversion of a transformed surface
- confidence: sure

## Custom ghosts with their own transform origin are off-center
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:73 (positionGhost)
- scenario: createGhost returns a 100 × 100 preview styled with transform-origin: top left. The placement subtracts 50 pixels and applies scale(0.92) around the top-left, putting its visible center four pixels left and above the pointer. A custom preview with an individual CSS translate is displaced by that translation as well. The same hook promises to center custom ghosts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement assumes centered origin and no individual transforms
- confidence: sure

## Changing a portal host during a drag makes the ghost jump
- where: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:70 (positionGhost)
- scenario: A host opted in with data-wzl-portal-host has a translated fixed containing block. While dragging, the app removes the attribute. The ghost is still mounted in that element, but fixedSeat(host) now measures the body or an outer host on the next move. The containing block has not moved and the ghost jumps by its translation.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/fixedSeat.ts
- size: function
- cause: seat measurement reselects the mount host
- confidence: sure

## A ghost is clipped by the transformed scroll host it is supposed to leave
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:48 (beginPointerDrag)
- scenario: An opted-in portal host wraps a scrollable list and has transform: translateZ(0) with overflow: auto. Drag a row to a sibling list outside that host. The fixed ghost uses the host as its containing block and is clipped as it leaves the first list, even though the drag remains live and the second list can take the drop.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts
- size: design
- cause: ghost mounted inside a clipping fixed containing block
- confidence: sure

## Escape can cancel a drag belonging to a different document
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:204 (useDragHandle onCancel)
- scenario: Mount drag handles in two same-origin documents with a shared hook module, such as a host page and a portalled iframe. While the first document has an active drag, open a pending press in the second document and press Escape there. The pending press's fallback cancels the first document's drag through the module-global activeDrag even though its session did not receive that Escape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global Escape fallback ignores the session document
- confidence: sure

## A registered drop zone inside a closed shadow root is unreachable
- where: packages/core/src/interactions/gestures/pointerDrag/dropZones.ts:34 (findZone)
- scenario: A custom element registers an internal HTMLElement as a drop zone via useDropZone. Its root was created with attachShadow({ mode: 'closed' }). On a move or release over the zone, document hit testing returns the host and deepElementAt cannot descend through host.shadowRoot. The registered zone is a descendant of that hit, so the containment filter discards it even though the zone itself could expose its root via getRootNode().
- evidence: read
- severity: low
- fix:
- size: design
- cause: hit testing only descends into open shadow roots
- confidence: sure

## A throwing start callback leaves the gesture active without a pointer session
- where: packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:129 (useDragGesture start)
- scenario: An adapter follows GesturesDemo.tsx and calls start before opening the pointer session. Its onStart throws while building the preview. start has already published active state and called onGestureStart. The exception prevents the adapter from opening the session, so release never reaches end or cancel and any overlay or resources allocated at start are left behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no cleanup when a start callback throws
- confidence: sure

## A drop-zone ref can lose the cleanup of a zone registered from its exit callback
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:225 (useDropZone ref callback)
- scenario: An imperative ref consumer detaches the hovered zone with bindZone(null). Its onOver(false) synchronously rebinds the same ref to a replacement element. The nested call registers the replacement, but the outer call resumes and clears cleanupRef, so later detaching the replacement leaves its registry entry behind and it can still take drops while connected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup ref cleared after invoking reentrant user code
- confidence: sure

## Form controls inside open shadow roots start an enclosing handle's drag
- where: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:143 (useDragHandle onPointerDown)
- scenario: A draggable row contains a web component with an input in its open shadow root. Press the input and move to select text. The row receives a pointer event retargeted to the web component host, so closest('input, button, select, textarea') misses the input and the row starts a drag at the threshold. The same control in light DOM is excluded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control exclusion only checks the retargeted event target
- confidence: sure

## Files read

packages/core/src/interactions/gestures/behaviorContexts.typetest.ts
packages/core/src/interactions/gestures/contexts.ts
packages/core/src/interactions/gestures/dragContexts.typetest.ts
packages/core/src/interactions/gestures/dragGesture/dragGesture.ts
packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts
packages/core/src/interactions/gestures/dragGesture/index.ts
packages/core/src/interactions/gestures/dragRadial/dragRadial.ts
packages/core/src/interactions/gestures/dragRadial/index.ts
packages/core/src/interactions/gestures/dragRect/dragRect.ts
packages/core/src/interactions/gestures/dragRect/index.ts
packages/core/src/interactions/gestures/dragScratch.typetest.ts
packages/core/src/interactions/gestures/frames.ts
packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts
packages/core/src/interactions/gestures/pointerDrag/dropZones.ts
packages/core/src/interactions/gestures/pointerDrag/index.ts
packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts

<!-- done: 12 findings, files read: 16 -->
