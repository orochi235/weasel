## `weasel.debug` set to `0` or `false` turns debugging on for the no-namespace check
- where: packages/routing/src/dlog.ts:42 (read)
- scenario: `localStorage.setItem('weasel.debug', 'false')` (or `'0'`, a common way to switch a flag off) → `read()` goes past the `'1' | 'true' | '*'` check and builds the set `{'false'}`, so `isDebugEnabled()` with no namespace returns `true` (`c.set.size > 0`), and every legacy global-flag caller starts tracing. It should read as off, the same as an empty value.
- evidence: read
- severity: low
- fix: packages/routing/src/dlog.ts
- size: line
- cause: off values not recognized
- confidence: sure

## A compound leaf's own path, read through `below`, skips the held default, so an encoded field's siblings differ from what its write starts from
- where: packages/routing/src/menus/compoundRows.ts:51 (below)
- scenario: an `object` leaf with no stored value yet, holding a boolean (or enum) field with an `encoding`. `booleanRows` calls `siblingsOf(src, 'obj.flag')`, which reads `values('obj')`. `inside('obj')` is false, so `below` returns `outer.values('obj')`, which is `undefined`, not `held()` (`prefObjectBase(leaf, …)`, the leaf's default). The encoding's `read`/`write` therefore see no siblings, while the write itself goes through `setIn(held(), …)` onto the default object. An encoding that derives the stored value from its siblings writes a value computed against nothing. `values(path)` should answer `held()` for the container path itself.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/compoundRows.ts
- size: line
- cause: container path excluded from `inside`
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
