## A carry can enter a surface that was unregistered during leave
- where: packages/routing/src/interactions/carry/carry.ts:123 (step)
- scenario: Crossing from A to B calls A's leave handler. If that handler synchronously deregisters B, step still enters B using the reference it selected before leave. B can open a preview or action after its teardown, and the next transition skips its leave because B is no longer registered. The carry should only enter a surface that is still eligible after A's callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale hit across a consumer callback
- confidence: sure

## The drag counts page scroll under nested sticky boxes after the outer box sticks
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:97 (scrollersOf)
- scenario: A sticky sidebar stays 10 pixels below the top of the viewport and contains a sticky handle whose top inset is 0. After the sidebar sticks, the handle stays at the same client coordinates and its offset relative to the sidebar stays constant. The walk remembers only the inner sticky box, whose offset contributes no correction, so 50 pixels of page scroll add 50 pixels to the reported local drag point even with a stationary pointer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one sticky correction per scroller
- confidence: sure

## A new session can lose its capture when the old one sees the new press
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:187 (onRepress)
- scenario: Open a session from a window capture listener on a mouse press. If the previous release was missed, the new session can successfully capture the same pointer on the same origin before the press reaches the document. The old session then sees the press, cancels as superseded and releases capture on that origin, leaving the new session active without the capture it requested.
- evidence: read
- severity: low
- fix:
- size: function
- cause: old teardown releases replacement capture
- confidence: sure

## A drag can swallow a click generated without a new pointer or key press
- where: packages/routing/src/interactions/pointerSession/swallowClick.ts:32 (swallowNextClick)
- scenario: A release arms suppression on a document but produces no click. Within 500 ms a script activates a button with button.click(). The document capture listener stops the button's handlers and cancels its default action. Suppression should apply only to the click produced by the designated release.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts, packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts, packages/ui/src/components/Along/useRunScroll.ts, packages/ui/src/useReorderDragList.ts, packages/ui/src/components/Tree/useTreeDrag.ts, packages/ui/src/components/ToolPalette/useToolCarry.tsx, packages/ui/src/components/ToolbarDock/useDockDrag.ts, packages/ui/src/components/Bar/useBarReorder.ts, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: design
- cause: suppression has no release identity
- confidence: sure

## A quick sweep can skip an item crossed between samples
- where: packages/routing/src/interactions/sweep/sweep.ts:151 (travel)
- scenario: With a fast diagonal sweep, the path can clip the corner of an ordinary 32-by-32 pixel toggle for only 2 CSS pixels. If that portion falls between two of the 4-pixel hit-test samples, the toggle never receives enter even though the pointer segment crosses it. The same failure hits narrow grid cells on straight sweeps.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: discrete samples miss short intersections
- confidence: sure

## The reserved-chord check misses reverse app and window switching
- where: packages/routing/src/interactions/browserReservedKeys.ts:44 (BROWSER_RESERVED_CHORDS)
- scenario: A binding for Cmd+Shift+Tab on macOS or Alt+Shift+Tab on Windows passes the reserved-chord check, although the OS uses the chord to cycle backward through apps or windows. Both forward switchers are listed, but their Shift variants fail the exact modifier check.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing shifted switcher entries
- confidence: sure

## A throwing leave handler prevents the carry source from hearing cancellation
- where: packages/routing/src/interactions/carry/carry.ts:152 (startCarry onCancel)
- scenario: A window blur cancels a carry over a surface whose leave action throws. The session has already torn down, but the throw skips the source's onCancel callback, so a source that removes its drag ghost there keeps showing it and cannot cancel the carry again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source notification depends on surface cleanup succeeding
- confidence: sure

## A rejected drag initialization can still commit
- where: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:59 (maybeActivate)
- scenario: A drag's onStart builds a preview by reading the dragged item, but that item was removed asynchronously after pointerdown and onStart throws. The first move has already set activated and may already have captured the pointer. Later events still call onMove and onEnd, which can attempt to use or commit preview state that never initialized. A failed start should terminate the session and run cancellation cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: activation survives a failed start callback
- confidence: sure

## Flat-tree traversal skips slots in closed shadow roots
- where: packages/routing/src/interactions/elementAt.ts:34 (flatParentOf)
- scenario: A custom element puts a sweep surface around a slot inside its closed shadow root. Its own code registers the inner surface and supplies slotted light-DOM buttons as items. Even if the shadow hit test returns the button, assignedSlot is null for a closed root, so traversal goes straight to the light-DOM host and the inner container fails the containment check. The button cannot start a sweep on the surface it is displayed in.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/sweep/sweep.ts, packages/routing/src/interactions/carry/carry.ts, packages/routing/src/interactions/pointerSession/pointerSession.ts
- size: design
- cause: slot lookup cannot see a closed root
- confidence: sure

## The reserved-chord check accepts physical codes the key matcher cannot match
- where: packages/routing/src/interactions/browserReservedKeys.ts:92 (keysOf)
- scenario: A configurable binding with key 'x', code 'keyr' and mod true reports a reload conflict. The checker folds the code to lowercase, but matchKeyOrCode compares physical codes case-sensitively, so the browser's 'KeyR' cannot match that code and the binding's reachable Mod+X is not reload.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validator and matcher normalize codes differently
- confidence: sure

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 10 findings, files read: 14 -->
