## A nested surface’s pointer release restarts its parent’s hover
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)
- scenario: Configure an outer surface with `pointer: false, hover: true` and put a dispatcher surface inside it. Move into the child, then click and release there. The move clears the outer hover, but the document capture listener forwards the release to `hover.released`, which accepts it because the composed path contains the outer surface. This restores the outer hover position and schedules a cursor refresh. A modifier change before the next move can even dispatch an outer hover action. The child should retain exclusive hover ownership unless the outer surface opts into `'through'`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release bypasses the nested-surface guard
- confidence: sure

## Entering directly over a nested surface briefly engages the parent’s held-key binding
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)
- scenario: Hold Alt outside an outer surface with an Alt-held `over` binding, then move directly onto a nested dispatcher surface at the outer edge. The browser sends a separate `pointerenter` targeted at the outer element. The nested-surface check sees the outer element as the target, so `keys.arrive` starts the outer action. The ensuing move targeted at the child releases it again. The outer action should never start on this path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor pointerenter target used as the physical hit
- confidence: sure

## Rebinding listeners loses keyboard reach under a stationary pointer
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:267 (trackPointerOver)
- scenario: Park the mouse over an inactive surface with an `over: true` shortcut. Change a channel switch, such as turning off WebKit pinch. The hook replaces the listener set on the same element. Press the shortcut without moving the mouse. The new tracker has no entry for the pointer and the new core starts with pointer-over false, so the shortcut is ignored until another pointer move. It should still resolve over the element the mouse never left.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: pointer presence is scoped to one listener attachment
- confidence: sure

## Falling back to a remaining pointer replays stale modifier state
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:273 (trackPointerOver)
- scenario: Leave a mouse resting over an inset, then touch the main view so that the touch is the latest pointer. Hold Shift+Space while the touch is down, then lift the finger without moving the mouse. When the touch leaves, `keys.at` uses the mouse’s old event, from before Shift went down. The view crossing replays Space without Shift, so an inset Shift+Space held binding fails to start even though Shift is still down.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: cached pointer sample doubles as current modifier snapshot
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts

<!-- done: 4 findings, files read: 2 -->
