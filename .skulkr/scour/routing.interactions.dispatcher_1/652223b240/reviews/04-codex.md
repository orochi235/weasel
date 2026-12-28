## Releasing a pointer over a nested surface reinstates the outer hover
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:218 (listenHover)
- scenario: With an outer dispatcher using `pointer: false, hover: true` and an inner dispatcher's canvas inside it, move onto the inner canvas and click. The outer move handler leaves its hover, but its document-capture pointerup handler calls `hover.released` on the same nested target. Because the event path contains the outer element, `releasedOver` accepts it, and the outer hover channel sets its last position and can restore its cursor and live prediction. The outer channel should keep yielding to the inner surface unless configured with `hover: 'through'`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested-surface filtering is applied to moves only
- confidence: sure

## A captured release back over the canvas can leave over bindings disengaged
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:294 (trackPointerOver)
- scenario: Hold a key with an `over` binding and drag a captured mouse pointer off the canvas. The outside move correctly releases the binding. Release back over the capture element without another delivered move. The release has the new coordinates, but this tracker ignores pointerup. Ending capture with the capture element still under the pointer need not generate a new pointerenter. The held binding should resume at the release point, but it stays disengaged until another move. The release-without-a-final-move sequence is also covered for pointer publishing in packages/core/src/input/usePublishPointer.test.tsx.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer-over tracking ignores captured release coordinates
- confidence: likely

## Adopting a mounted surface leaves its document and window listeners in the old realm
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:63 (attachInput)
- scenario: Move the same mounted surface element from an iframe into the parent document, as the adoption test in packages/core/src/input/usePublishPointer.test.tsx does for the pointer publisher. Element listeners still receive pointer moves, while keydown, keyup, blur, paste, and document-level hover releases remain attached in the iframe. The hook's element-swap check compares element identity, which adoption preserves, so a render alone does not reattach those listeners. Input should follow the surface into its new document.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: document and window captured for the lifetime of the element
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts

<!-- done: 3 findings, files read: 2 -->
