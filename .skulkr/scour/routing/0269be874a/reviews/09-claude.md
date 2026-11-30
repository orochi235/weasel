# Findings: routing

## An action leaf naming a parametric action, or an `actions` leaf, drops the leaf's `access` from every row it draws
- where: packages/routing/src/menus/resolveMenu.ts:149 (actionRows), packages/routing/src/menus/resolveMenu.ts:161 (rowsOf, `case 'actions'`)
- scenario: a menu schema has `pref.action(...)` with `access: 'z'` naming an action with two variants (or an `actions` leaf with `access`). `actionRows` passes `leaf.access` to `itemOf` only when the action yields one item; with several it calls `itemOf(ctx, it, key, label, off)` without it, and the `actions` case never passes it either. The rows come out with no `access`, so the declared access key does nothing. The single-item path keeps it, so the same leaf option works or not depending on how many variants the action has.
- evidence: read
- severity: low
- size: line
- cause: option not forwarded on the multi-item paths
- confidence: sure

## `weasel.debug` set to `false` or `0` turns on the "any namespace" flag
- where: packages/routing/src/dlog.ts:43 (read)
- scenario: `localStorage.setItem('weasel.debug', 'false')` (or `'0'`), meaning off. `read` only recognizes `'1'`/`'true'`/`'*'` as special, so it builds `set = {'false'}`. Then `isDebugEnabled()` with no argument returns `c.set.size > 0`, which is true: the legacy global-flag check reports debugging on. It should report off.
- evidence: read
- severity: low
- size: line
- cause: no recognized "off" values
- confidence: sure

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
