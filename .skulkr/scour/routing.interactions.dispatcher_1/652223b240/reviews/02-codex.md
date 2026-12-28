## Releasing a pointer in a nested surface restores the outer hover
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)
- scenario: Configure an outer dispatcher with `pointer: false, hover: true` and put an ordinary dispatcher inside it. The outer move handler correctly leaves when the pointer moves into the inner surface. Release a mouse button inside the inner canvas and keep the mouse still. The outer document listener calls `hover.released`, whose `releasedOver` check accepts the outer canvas in the event path. This installs the inner position as the outer hover again, letting the outer dispatcher paint its cursor or dispatch a hover on the next modifier change. The nested surface should remain outside the outer hover unless it opted into `hover: 'through'`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointer-up bypasses the nested-surface check
- confidence: sure

## Rebinding listeners forgets that the resting pointer is over the canvas
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:268 (trackPointerOver)
- scenario: Rest the mouse over a canvas with an `over: true` keyboard binding, then use the keyboard to change an unrelated channel setting such as `wheel`. The hook tears down and recreates the listener set on the same element. A new empty pointer map and a false over flag make the binding stop working until the mouse moves, even though the pointer never left. With inset views, the same reset also loses the position needed to route the key.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: pointer presence is scoped to a replaceable listener set
- confidence: sure

## Adopting a mounted canvas leaves its page listeners in the old document
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:63 (attachInput)
- scenario: Move the existing canvas element into a same-origin popout while keeping the dispatcher mounted and the canvas ref pointing to that element. Element listeners move with it, but the hook's surface-swap check compares element identity and leaves this listener set attached. Keyboard and paste listeners still hear the opener. Document-level hover release and WebKit pinch boundary listeners still hear the old document. Input and cleanup should follow the new owner document, as the held-pointer tracker already does.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: one-time owner document capture with identity-only rebinding
- confidence: sure

## A key trace loses the physical key that made a binding match
- where: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts:48 (buildDispatchRecord)
- scenario: Press the physical `BracketRight` key on a layout where it types a character other than `]`. The grow binding from `packages/routing/src/tools/toolOptionSteps.ts` matches by code, but the record keeps only the typed character and shows a route named for `]`. It omits the input's code, so the saved trace has no way to show why the bracket binding matched or to distinguish two physical keys producing the same character. Keep the code alongside the typed key when the event supplies it.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts
- size: design
- cause: the record projects the logical key alone
- confidence: sure

## A nested surface appearing under a stationary pointer leaves the outer over binding active
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)
- scenario: Hold an outer surface's `over: true` key, then reveal a nested dispatcher beneath the stationary mouse without removing the outer surface. The pointer enters the inner element and is still within the outer element's DOM boundary. The inner boundary events do not trigger the outer surface's non-bubbling enter or leave listeners. Without a move, the outer map retains the pointer and the outer held action stays engaged. This also occurs when the move into a nested surface is stopped by a control before bubbling to the outer surface. The outer binding should release as the inner surface takes over.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested target changes are observed only through bubbling pointer moves
- confidence: likely

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts

<!-- done: 5 findings, files read: 2 -->
