## Redrawing a number row can retain a value outside its new bounds
- where: packages/menu/src/controller.ts:188 (createMenuController.setEntries)
- scenario: Write 80 to a row opened at 10 with max 100, then redraw it with the same key and opening value but max 50. The displayed held value remains 80 until the next write even though the redrawn row is bounded at 50.
- evidence: read
- severity: medium
- fix: packages/menu/src/numberValues.ts, packages/menu/src/heldValues.ts
- size: function
- cause: number carry uses generic equality without applying new bounds
- confidence: sure

## A redraw can leave a pending hover timer targeting a newly disabled submenu
- where: packages/menu/src/controller.ts:184 (createMenuController.setEntries)
- scenario: Hover an enabled submenu and redraw it disabled before the opening timer expires. The timer still calls openAt, which republishes the same highlight and notifies subscribers even though the pending open is no longer valid.
- evidence: read
- severity: low
- fix: packages/menu/src/hover.ts
- size: function
- cause: timer validates stack depth but does not validate the target row
- confidence: sure

## Enter dispatches an edit for a read-only color row
- where: packages/menu/src/keys.ts:70 (keyStep)
- scenario: Give a host an enabled color row with no setter, highlight it, and press Enter. The controller calls the host's picker-opening callback for a row that cannot accept edits, although isChoosable rejects the same row.
- evidence: read
- severity: medium
- size: line
- cause: keyboard activation checks disabled but ignores color writability
- confidence: sure

## A queued diagonal hover clears the highlight after its root target is removed
- where: packages/menu/src/hover.ts:46 (carryDeferred)
- scenario: Open a root submenu and move diagonally across its sibling, queuing that sibling's hover. Redraw with the open submenu still present and the sibling removed. carryStack returns its root fallback of [null], which is mistaken for a carried hover over padding. If the redraw also removes the highlighted child and closes its panel, the timer clears the surviving root highlight. The removed hover should be dropped.
- evidence: read
- severity: medium
- size: line
- cause: missing root row and intentional null hover share the same carry result
- confidence: sure

## Pressing the open submenu row leaves a queued switch to a sibling armed
- where: packages/menu/src/controller.ts:172 (createMenuController.press)
- scenario: Open a submenu, move diagonally over a sibling to defer its hover, then press the open submenu row before the timer expires. A host that sends the press without a new hover gets an unexpected switch to the sibling when the grace expires.
- evidence: read
- severity: medium
- size: line
- cause: already-open press returns before canceling pending pointer work
- confidence: sure

## A close hook can reenter dismissal before the controller marks itself closed
- where: packages/menu/src/controller.ts:127 (createMenuController.finish)
- scenario: A beforeClose hook commits a draft with setText and a synchronous subscriber requests Escape to dismiss after the commit. The nested finish runs the hook again and calls onClose, and the outer finish calls onClose a second time. A close hook that requests Escape directly recurses until it throws.
- evidence: read
- severity: medium
- size: function
- cause: closing has no reentrancy guard while writes are still allowed
- confidence: sure

## A setter rollback misses a value carried to a replacement row
- where: packages/menu/src/heldValues.ts:19 (createHeld.write)
- scenario: A setter synchronously redraws its row with the same opening value and key, then throws. The prewritten value is carried to the new object during the setter, but the catch restores or deletes only the old key. The failed value remains visible on the replacement row.
- evidence: read
- severity: medium
- size: design
- cause: rollback uses pre-redraw object identity after carry replaces the map
- confidence: sure

## Pressing a disabled submenu closes the currently open child
- where: packages/menu/src/controller.ts:175 (createMenuController.press)
- scenario: In a headless host press a disabled submenu sibling while another submenu is open. The disabled press highlights the sibling and closes the open child, while pressing a disabled item or applying the disabled submenu's access letter has no effect. isChoosable rejects the disabled submenu for presses.
- evidence: read
- severity: low
- size: line
- cause: non-item press bypasses the common choosability check
- confidence: sure

## A synchronous redraw can prevent the hovered submenu from opening
- where: packages/menu/src/hover.ts:79 (createHover.hoverNow)
- scenario: Hover a submenu at index 0. A subscriber redraws the menu on highlight, moving that submenu to index 1 and putting a regular item at index 0. The highlight carries to index 1, but hoverNow inspects index 0 after notifying and never starts the submenu timer.
- evidence: read
- severity: medium
- size: function
- cause: hover reads the old index after synchronous notification
- confidence: sure

## Files read

packages/menu/src/access.ts
packages/menu/src/carryStack.ts
packages/menu/src/controller.ts
packages/menu/src/dismiss.ts
packages/menu/src/entries.ts
packages/menu/src/heldValues.ts
packages/menu/src/hover.ts
packages/menu/src/index.ts
packages/menu/src/keyPlan.ts
packages/menu/src/keys.ts
packages/menu/src/links.ts
packages/menu/src/numberText.ts
packages/menu/src/numberValues.ts
packages/menu/src/pbt.fixture.ts
packages/menu/src/placement.ts
packages/menu/src/triangle.ts
packages/menu/src/typeahead.ts

<!-- done: 9 findings, files read: 17 -->
