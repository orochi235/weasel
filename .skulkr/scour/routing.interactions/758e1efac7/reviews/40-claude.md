## A second touch on a control-drag root is never offered to its drags, so a finger cannot take a drag over as the hook's callers expect
- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:137 (attach / press)
- scenario: Finger 1 (`pointerType: 'touch'`) holds a drag on a root and finger 2 presses the same root. `attach` feeds both to one pointer recognizer, whose `press` withholds the `stage: 'press'` dispatch once two touches are held (`hand < 2` in `pointerRecognizer.ts`), and a control drag is bound only to that dispatch. No `begin` is asked, and with `onlyOpened` the session is canceled at once, so `press` answers false. The hook promises that "each primary press is offered to `drags` in order", and docs/unruled.md (2026-12-16) states that "a second finger still takes a floating box or a scrolling run over from the first". `useFloatingPlacement`'s `begin` has the takeover code (`holder`), but with real fingers it never runs: the box stays with finger 1. The same presses work as mouse or pen, or with no `pointerType`, which is what the takeover tests send (`useFloatingPlacement.endings.test.tsx:133`, `useRunScroll.endings.test.tsx:144`), so they pass.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/controlDragInput.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: the recognizer's multitouch claim applies to a surface that has no multitouch
- confidence: sure

## A control stays deaf to presses after a Suspense boundary hides and shows it again
- where: packages/routing/src/interactions/controlDrag/useControlDrags.ts:35 (useControlDrags)
- scenario: A mounted control (a slider, a timeline lane) sits in a `<Suspense>` boundary whose other content suspends again and then resolves. React runs the control's layout cleanup on hiding, which is `input.listenOn(null)` and removes the `pointerdown` listeners. On reveal React re-runs layout effects only. The re-attach, `input.listenOn(root.current)`, is in a passive `useEffect`, which React neither tore down nor runs again unless the control itself re-renders. A control whose props did not change bails out, so it looks normal and ignores every drag until something re-renders it. It should listen again as soon as it is shown.
- evidence: read
- severity: medium
- size: function
- cause: listener detached in a layout cleanup but attached in a passive effect
- confidence: likely

## `browserReservedChord` calls Ctrl+arrow free on a Mac, where Mission Control takes it
- where: packages/routing/src/interactions/browserReservedKeys.ts:39 (BROWSER_RESERVED_CHORDS)
- scenario: `browserReservedChord({ kind: 'key', key: 'ArrowLeft', mods: { ctrl: true } }, true)` answers `null`, as do ArrowRight, ArrowUp and ArrowDown. macOS binds Ctrl+Left/Right to moving between spaces, Ctrl+Up to Mission Control and Ctrl+Down to App Exposé by default, ahead of the browser, so such a binding does not reach the page. The module lists chords "a major browser or the desktop under it takes before a page can", errs toward listing, and already lists the comparable macOS system chords (Ctrl+Space, Cmd+Space, Cmd+Tab). The arrows appear only under Mod+Alt on Apple, so a keymap check passes a shortcut that never fires for most Mac users.
- evidence: read
- severity: medium
- size: line
- cause: missing table entries
- confidence: sure

## `matchesKeyBinding` never matches a binding on Shift or Control itself, where the gesture matcher does
- where: packages/routing/src/interactions/keyHelpers.ts:57 (matchesKeyBinding)
- scenario: `{ key: 'Shift' }` against the Shift key's own keydown (`key: 'Shift'`, `shiftKey: true`) answers false, because the event's own flag counts as a forbidden modifier. `{ key: 'Control' }` fails the same way, and on a Mac no field of `KeyBinding` can relax Ctrl, so no spelling of it matches. `matchSpec` handles this through `modsForKey` in gestures' `match.ts` ("A modifier key's own keydown reports its own flag set, so that flag is not counted against the spec"), so the same key and modifiers fire as a `key` gesture spec and not as a `KeyBinding`. The function's doc says it is shared "so the rules can't drift".
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/keyHelpers.ts, packages/gestures/src/ui/match.ts
- size: function
- cause: a modifier key's own flag is not exempted, as `modsForKey` does
- confidence: sure

## Holding Escape to cancel a drag also closes the dialog the drag is in, by the key's auto-repeat
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:20 (offerEscape)
- scenario: A drag is live inside a dialog that closes on an Escape keydown, and the user holds Escape past the repeat delay. The first keydown cancels the drag and is stopped. That was the only taker, so the window listener is removed, and the next keydown of the same press (`repeat: true`) passes to the dialog and closes it. With two drags live, the repeat cancels the second one instead. The doc says "one press backs out of one drag; a taken press goes no further", but each auto-repeat is treated as a new press. Repeats of a taken press should be swallowed until its keyup.
- evidence: read
- severity: low
- size: function
- cause: `event.repeat` is not considered, and the listener goes with the last taker
- confidence: sure

## A missed release sweeps every item up to where the pointer comes back in `createSweepAction`, but not in `createSweepDrag`
- where: packages/routing/src/interactions/sweep/sweep.ts:218 (createSweepAction)
- scenario: Sweep a row of toggles, leave the window, release there, and re-enter over the far end of the row. The dispatcher ends the drag at that buttonless move, and the action's `onEnd` calls `driver.end('commit', end.world)`, which hit-tests every 4 px from the last held point and enters (toggles) items the pointer never crossed while held. `createSweepDrag`, documented as "the same sweep as a control drag", passes no point when `why === 'missed'` and commits only what was visited. docs/unruled.md rules both ways: 2026-11-24 has dispatcher drags end at that move, while 2026-12-22 has a control sweep commit its last held point, since the move "does not tell the sweep where that happened". That later reason holds equally for the action, which has no way to learn that a release was missed.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/sweep/sweep.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/actions/invoker.ts
- size: design
- cause: the missed-release fact is not carried to an ongoing action's end
- confidence: likely

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/controlDrag/controlDrag.ts
packages/routing/src/interactions/controlDrag/controlDragInput.ts
packages/routing/src/interactions/controlDrag/editRun.ts
packages/routing/src/interactions/controlDrag/index.ts
packages/routing/src/interactions/controlDrag/useControlDrags.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/layoutKeys.ts
packages/routing/src/interactions/pointerSession/escapeTakers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 6 findings, files read: 21 -->
