## A menu `action` leaf naming a multi-variant action drops the leaf's `access` on every row
- where: packages/routing/src/menus/resolveMenu.ts:154 (actionRows)
- scenario: a menu schema leaf `{ kind: 'action', action: 'align', access: 'a' }` where `align` has several variants → `items.length > 1`, so each row is built with `itemOf(ctx, it, …, off)` and no `access` argument; the rows carry no `access` key, while the same leaf naming a one-variant action gets `access: 'a'`. The `actions` leaf kind (line 168) drops its leaf's `access` the same way. The option should reach every row the leaf draws, as it does for the single-item path and every value row.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: line
- cause: option passed on one path only
- confidence: sure

## Unmounting the latest selection publisher empties the slot while another live canvas still holds a selection
- where: packages/routing/src/ambient/SelectionContext.tsx:127 (usePublishSelection cleanup)
- scenario: two canvases under one provider; A publishes `[n1]`, then B publishes `[n2]` (slot = B's). B unmounts: the slot still equals B's serialization, `held` now holds only A's `[n1]` (≠ B's), so the cleanup publishes `[]`. A never republishes, because its effect keys on its own serialization, which did not change, so the command palette and status bar read an empty selection while A still has `n1` selected, until A's selection next changes. The cleanup should hand the slot to a remaining live publisher (it already has every live one's serialization in `held`, but only the string, not the ids) rather than clear it.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: held map keeps serializations, not republishable values
- confidence: likely

## Files read
packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 2 findings, files read: 35 -->
