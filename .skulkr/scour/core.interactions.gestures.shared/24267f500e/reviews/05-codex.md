## Resize handle entries expose writable fields that throw on assignment
- where: packages/core/src/interactions/gestures/resizeHandles.ts:21 (ResizeHandleAnchor)
- scenario: A consumer uses resizeHandlesFor to get the standard layout for custom chrome and assigns a custom tag to one returned entry. The assignment typechecks because only the array is typed readonly, but frozenTable freezes the entries, so the assignment throws in an ES module. The nested anchor has the same mismatch. The returned type should reject writes to the frozen entries and their anchors.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: shallow readonly array type for deeply frozen entries
- confidence: sure

## Settlement callback documentation omits behaviors without a start hook
- where: packages/core/src/interactions/gestures/types.ts:125 (ActionBehavior.onSettled)
- scenario: Register a move behavior with onMove and onSettled but no onStart. On drop or Escape, closeRun passes the entire behavior list to runBehaviorSettled and the callback runs. The documented condition says settlement is for behaviors whose onStart ran. Document that omitting the optional start hook still participates in settlement.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: callback contract describes hook execution instead of behavior participation
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 2 findings, files read: 6 -->
