## `spin` reports a disabled (or closed-menu) number row's arrow key as handled though nothing moves
- where: packages/menu/src/numberValues.ts:28 (createNumberValues → spin)
- scenario: a renderer calls `controller.spin(e, 'ArrowUp')` on a highlighted row with `disabled: true`, or after the menu closed. `spinKey` returns a number, `setNumber` → `write` drops it because the row is disabled or `closed()` is true, and `spin` still returns `true`. `MenuController.spin` promises that it returns true only when it moved the row ("False for any other key"). A host that routes keys as `spin(...) || key(...)` swallows ArrowUp/ArrowDown on a disabled number row, so the keyboard highlight cannot leave it. It should return false when the write is refused. No caller in the tree reaches this today: hud's `chipRepeat` checks `disabled` itself.
- evidence: read
- severity: low
- fix: packages/menu/src/numberValues.ts, packages/menu/src/heldValues.ts
- size: function
- cause: return value ignores whether the write landed
- confidence: sure

## Files read
packages/menu/src/access.ts
packages/menu/src/controller.ts
packages/menu/src/dismiss.ts
packages/menu/src/entries.ts
packages/menu/src/heldValues.ts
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

<!-- done: 1 findings, files read: 15 -->
