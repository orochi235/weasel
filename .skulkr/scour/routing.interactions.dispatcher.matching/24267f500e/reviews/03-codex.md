## Reentrant UI begin leaves two handles for the same action
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:85 (begin)
- scenario: Starting a second scrub commits the first. Its onEnd synchronously starts another scrub of the same action. That nested scrub opens successfully, then the outer begin opens another handle and replaces the byAction entry. Subsequent begins only commit the tracked handle, leaving the nested scrub and its previews in flight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement invokes user code before reserving or rechecking the action slot
- confidence: sure

## Synchronous handle subscription can leave a canceled gesture engaged
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:72 (open)
- scenario: A handle's subscribe immediately emits its current snapshot. A dispatcher listener reacting to that notification calls cancelAll. Cancellation removes the handle before its unsubscribe, owner, and opening metadata have been stored. When subscribe returns, open stores them anyway, so the subscription survives cancellation and phase tests still see the canceled owner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriber callback runs during partially published registration
- confidence: sure

## Exclusive claim warning cache retains every distinct dead claim owner
- where: packages/routing/src/interactions/dispatcher/matcher.ts:119 (reportDeadClaim)
- scenario: In development, a dynamic editor assigns affordance owners per generated widget and repeatedly clicks widgets whose actions are absent. Each distinct owner remains in the module-level warning cache after the widget and dispatcher are gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level diagnostic deduplication
- confidence: sure

## Missing action warning cache retains every distinct unresolved action ID
- where: packages/routing/src/interactions/dispatcher/walk.ts:194 (reportUnregistered)
- scenario: Loading and closing documents with unresolved custom action IDs and pressing their bindings adds each distinct ID to a module-level set. Closing the document and dispatcher releases none of the stored IDs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level diagnostic deduplication
- confidence: sure

## A click binding in an open keymap suppresses middle-button panning
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:115 (routeThroughKeymap)
- scenario: Open a keymap containing a click binding and middle-drag over a matching target. The buffered middle press is recast as a click for the probe and withheld from the normal pan binding. Middle presses never synthesize a click, so the keymap holds the press for a stroke that cannot arrive.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: speculative stroke matching ignores the physical button
- confidence: sure

## A keymap can close on the first click of a double-click it binds
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:122 (routeThroughKeymap)
- scenario: A tapped keymap binds double-click on a group. The view classifies a press on its member as a mark and supplies the group through doubleClickBody. The first click's synthetic double-click probe sees the mark, so the keymap closes. The recognizer's actual double-click uses the group and arrives too late to reach the binding.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pressFacts.ts, packages/gestures/src/recognizer/samples.ts, packages/gestures/src/ui/inputEvent.ts
- size: function
- cause: speculative double-click uses single-click classification
- confidence: sure

## Keymap lookahead treats ineligible actions as available
- where: packages/routing/src/interactions/dispatcher/predict.ts:18 (bindsInKeymap)
- scenario: An open keymap declares a click whose action's eligible rule is currently false. An otherwise valid tool drag is withheld because the click probe sees the ineligible binding in ordered. The same probe can keep a tapped keymap open after a click on which its double-click action is ineligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ranking retains ineligible matches and the probe treats them as live
- confidence: sure

## Prediction picks carry actions that cannot run at the input stage
- where: packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)
- scenario: On carry release, put an ongoing carry action ahead of an immediate drop action with matching specs. resolveOnly predicts the ongoing action, while dispatch skips that timing at the drop stage and fires the immediate action. This mismatch follows from the event and invoker timing alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: carry timing check exists only in invocation
- confidence: sure

## Prediction reports invalid ongoing press bindings as winners
- where: packages/routing/src/interactions/dispatcher/walk.ts:179 (walk)
- scenario: Bind an ongoing invoker to pointerDown. resolveOnly and explain report a winner for the eager press, while handleInput stops unhandled as misbound before it calls start. The dispatcher can determine the mismatch in a pure query.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: binding timing validation happens after the predictive walk exits
- confidence: sure

## Immediate actions lose the drop's client coordinates
- where: packages/routing/src/interactions/dispatcher/inputFacts.ts:174 (carried)
- scenario: A canvas drop action uses ImmediateParams.clientX and clientY to open an HTML confirmation at the release point. The ingest channel supplies both in the drop event, but the action receives only the world position and payload. Without the client position it cannot use the same placement logic as a click action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared drop and paste parameter branch omits drop-only coordinates
- confidence: sure

## A dispatcher with keyboard disabled can keep the registry's key lease
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:135 (useDispatcherIn)
- scenario: Canvas A holds keys and canvas B precedes it in key order. Turn off A's keyboard prop, or unmount A's keyboard-enabled dispatcher while an enabled pointer-only dispatcher shares its registry. A still holds the registry's key lease without a keyboard listener, so B cannot regain ordinary shortcuts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useKeyLease.ts
- size: line
- cause: lease tracks input enablement without tracking keyboard participation
- confidence: sure

## Replacing the canvas element leaves listeners on the old element
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: A host retains one canvasRef object and conditionally replaces the DOM element holding it, for example by changing the canvas key. The ref points to the replacement after commit, but every listener effect dependency can stay equal. Pointer and wheel listeners remain on the detached canvas and the new canvas receives no dispatcher input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listener effect tracks ref identity instead of the mounted element
- confidence: sure

## UI auto-commit can reopen a handle after teardown
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:85 (begin)
- scenario: Begin a second UI scrub for an action whose first handle's onEnd synchronously switches tools or otherwise calls cancelAll. The cancellation runs during commitPrior, before begin captures the ending counter. The outer begin then starts a new scrub and leaves it live after cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown generation is captured after the replacement's first callback
- confidence: sure

## A declined binding variant blocks a runnable variant of the same action
- where: packages/routing/src/interactions/dispatcher/walk.ts:160 (walk)
- scenario: A view-specific key binding supplies a disabled reorder variant, and a less specific binding on the same key supplies a permissible reorder variant. The gate declines the first using its params. The walk skips the second by action ID even though Action.enabled explicitly answers per variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate detection ignores binding params
- confidence: sure

## An unsubscribe exception aborts cancellation before handles can end
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:62 (forget)
- scenario: Cancel all during two live gestures after one handle's subscription cleanup starts throwing. Forgetting the first removes its handle, then throws before takeAll returns. Its onEnd never runs, later handles stay in flight, and UI tracking may already have been cleared by cancelAll.
- evidence: read
- severity: low
- fix:
- size: function
- cause: user-supplied unsubscribe runs inline without exception isolation
- confidence: sure

## Replacing the view resolver leaves redraw watching the previous view set
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:205 (useDispatchersChanged)
- scenario: Rerender with a replacement views object whose subscription reports only future changes and whose targets already contain a different dispatcher. The effect subscribes without telling the redraw watcher to resync. A UI-driven overlay on the new view can change without requesting redraw, while the old dispatcher keeps its redraw subscription.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: changing the view subscription never announces the replacement snapshot
- confidence: sure

## A UI-driven handle loses the action's active cursor
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:107 (begin)
- scenario: Start an ongoing action through a UI control while the pointer is over the surface. The action declares activeCursor and returns a preview handle without its own cursor. The dispatcher has the handle in flight but cannot use the declared active cursor because UI begin drops the action metadata.
- evidence: read
- severity: low
- fix:
- size: line
- cause: UI registration omits opening action metadata
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 17 findings, files read: 16 -->
