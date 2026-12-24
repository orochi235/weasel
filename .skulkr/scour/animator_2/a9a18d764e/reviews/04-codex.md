## A forward-running stagger can discard a nested stagger when the animator is reversed
- where: packages/animator/src/stagger.ts:156 (CompositeHandle.startDue)
- scenario: Start an outer stagger with a long first tween and a delayed second item whose factory starts an inner stagger. Reverse the animator and set the outer stagger's time scale to -1 before the second item is due. The two signs make the outer stagger run forward, so it dispatches the second item normally. The inner stagger opens with its registration's default scale of +1, reads a negative rate, starts no items, and finishes in opened(). The outer stagger applies its scale only once the inner factory returns, after the inner registration has already left. The inner items should start with the outer stagger's effective direction.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/core.ts, packages/animator/src/engine/table.ts
- size: design
- cause: child pace inherited after synchronous initialization
- confidence: sure

## Nested staggers can wait on each other indefinitely
- where: packages/animator/src/stagger.ts:287 (runStagger)
- scenario: Start an outer stagger whose first factory creates and returns an inner stagger. Give the inner stagger one delayed factory that returns the outer handle after it has been assigned. The own-ID check accepts both edges. Each composite watches the other for completion, both put themselves to sleep after dispatch, and both stay active forever. The invalid cyclic child should be rejected and the affected run torn down.
- evidence: read
- severity: low
- fix:
- size: design
- cause: only direct self-dependencies are checked
- confidence: sure

## Files read

packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 2 findings, files read: 5 -->
