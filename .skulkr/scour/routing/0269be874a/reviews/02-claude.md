## Clicking a union's already-checked variant row resets the union to that variant's default, wiping its fields
- where: packages/routing/src/menus/compoundRows.ts:162 (unionRows)
- scenario: a menu draws a `union` leaf whose stored value is variant `a` with edited fields (`{ kind: 'a', size: 7 }`). The user opens the submenu and clicks the checked "A" radio row (an ordinary thing to do in a menu, e.g. to confirm or close). `run` calls `onChange(path, prefVariantDefault(leaf, 'a'))`, replacing the value with `{ kind: 'a', size: <default> }`. Choosing the variant already held should change nothing; the Prefs form's `UnionPicker` (a select) never fires for re-picking the current key, so the two surfaces answer "re-choose the current variant" differently.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/compoundRows.ts
- size: line
- cause: run does not skip the current variant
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

<!-- done: 1 findings, files read: 35 -->
