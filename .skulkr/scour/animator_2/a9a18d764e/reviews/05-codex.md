## A rejected foreign handle can leave the factory's local animations running
- where: packages/animator/src/stagger.ts:298 (runStagger)
- scenario: An item factory starts a tween on the stagger's animator and returns a tween handle from a second animator, for example when a helper returns the wrong handle from a pair it starts. The ownership check throws and cancels the stagger, but the local tween for the failing item keeps running because it has not been added as a child and the start transaction has already succeeded. The failed item should roll back its local starts just as it does when the factory returns the stagger's own handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership validation outside the start transaction
- confidence: sure

## Nested stagger factories can create a completion cycle
- where: packages/animator/src/stagger.ts:287 (runStagger)
- scenario: An outer stagger starts and returns an inner stagger as its child. A delayed item in the inner stagger returns the outer handle from a captured variable after that variable has been assigned. Both ownership checks pass and each stagger waits for completion of the other. After every ordinary tween ends, both supervisors remain registered indefinitely. Rejecting the ancestor as a child would break the cycle, as the existing self-handle check does for a cycle of length one.
- evidence: read
- severity: low
- fix: packages/animator/src/supervisor.ts
- size: design
- cause: self-handle check misses ancestor dependencies
- confidence: sure

## Pausing a large due batch can permanently drop its remaining items
- where: packages/animator/src/stagger.ts:154 (startDue)
- scenario: Stagger a large batch of data rows at the same nonzero delay and pause its handle from the first due item's factory. The remaining due items have already been removed from pending, and spreading the remainder into push can exceed the JavaScript engine's argument limit. The frame callback throws, losing the unstarted items while outstanding still includes them. After resume the remaining rows should start and the stagger should be able to finish.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread when restoring pending items
- confidence: sure

## Files read

packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 3 findings, files read: 5 -->
