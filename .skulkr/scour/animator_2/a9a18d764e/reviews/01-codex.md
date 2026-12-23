## A rejected foreign handle leaves local animations from the same factory running
- where: packages/animator/src/stagger.ts:298 (runStagger)
- scenario: A factory starts a tween on the stagger's animator, then mistakenly returns a tween from a second animator. The stagger throws the ownership error and cancels earlier items, but the local tween started by the failing item still ticks. The same local tween would be rolled back if the factory itself threw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership validation runs outside the start rollback
- confidence: sure

## A cancellation error can hide the foreign-handle diagnostic
- where: packages/animator/src/stagger.ts:299 (runStagger)
- scenario: The first item returns a tween whose onCancel throws. The second returns a handle from another animator. The caller sees the first item's cleanup exception instead of the error identifying the second item's invalid handle. The adjacent factory-error path preserves the original start failure through the same cleanup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership failure cancels before throwing its diagnostic
- confidence: sure

## A target hidden behind an unknown item type can redirect an onTick tween
- where: packages/animator/src/stagger.ts:335 (perItem)
- scenario: Pass a list typed readonly unknown[] that includes a numeric target to `stagger(items, 20).tween({ from: 0, to: 1, ms: 100, onTick })`. OffTargets admits the onTick overload because TargetsIn<unknown> is never. At runtime the tween also writes to the target, although the accepted onTick options describe a callback-only animation.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: implicit target routing disagrees with the overload for widened item types
- confidence: sure

## Pausing the first item of a large due batch can lose every remaining item
- where: packages/animator/src/stagger.ts:154 (CompositeHandle.startDue)
- scenario: Stagger 200,000 marks with zero delay and pause the composite by key in the first factory before returning its tween. Restoring the remaining due entries spreads them as arguments to Array.push, exceeding the argument limit in V8. The due batch was already removed from pending. Resuming the registered stagger cannot start the lost items or complete the composite.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread while restoring queued items
- confidence: sure

## Files read

packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 4 findings, files read: 5 -->
