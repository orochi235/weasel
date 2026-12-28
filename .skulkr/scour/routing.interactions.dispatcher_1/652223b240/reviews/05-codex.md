## Hover-only outer surfaces reclaim the cursor on a nested release
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)
- scenario: Put a nested dispatcher surface inside a host using `pointer: false, hover: true`, as in labkit's HostActions configuration. Move onto the nested surface and click without moving again. The outer move listener yields to the nested surface, but its document-capture pointerup listener calls `hover.released` unconditionally. Because the release path includes the outer element, the outer hover channel stores the point and schedules a cursor refresh there. The outer surface should keep yielding on that release, just as it does on moves, unless hover is explicitly set to `through`.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: release listener bypasses nested-surface check
- confidence: sure

## Falling back to another pointer can replay held keys with stale modifiers
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:273 (trackPointerOver)
- scenario: Leave a mouse parked over the left view, then move a pen over the right view. Press Shift+A for an `over` held-key binding that requires Shift, then lift the pen out of range while the keys stay down. The tracker falls back to the mouse's saved event from before Shift went down. The held-key crossing logic releases the right view's action and replays A with that old event's `shiftKey: false`, so the left view's Shift+A action fails to start even though Shift is still held.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: cached pointer position also supplies historical modifiers
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts

<!-- done: 2 findings, files read: 2 -->
