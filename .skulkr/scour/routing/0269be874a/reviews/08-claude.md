# routing — blind review findings

## A publisher unmounting clears the shared selection slot even while another live publisher holds a selection
- where: packages/routing/src/ambient/SelectionContext.tsx:127 (usePublishSelection, unmount effect)
- scenario: two canvases under one `<SelectionContextProvider>`. Canvas A selects `[a]` and publishes; canvas B then selects `[b]` and publishes (slot = `[b]`). B unmounts: the slot still equals B's `[b]`, and no live publisher holds `[b]`, so the cleanup publishes `[]`. A still has `[a]` selected, but its effect keys on its own serialized selection, which hasn't changed, so it never publishes again. A status bar or command palette reading the context shows nothing selected until the user changes A's selection. It should fall back to a selection a live publisher still holds, for example the most recently published entry left in `held`, not empty.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: clears to `[]` without republishing a surviving publisher's selection
- confidence: sure

## A compound leaf's own path reads the raw stored value, while every path below it reads the defaulted `held()` value
- where: packages/routing/src/menus/compoundRows.ts:45 (below → values)
- scenario: an `object` leaf with no stored value, or with a scalar that `fromScalar` lifts, holds a boolean or enum field that has an `encoding`. `objectRows` builds `held = prefObjectBase(leaf, stored)`, which applies defaults and lifts the scalar, and `values('obj.x')` walks through it. `valueRows.siblingsOf` asks for `values('obj')`, the parent path itself. `inside('obj')` is false, so that call goes to `outer.values('obj')` and gets `undefined` or the raw scalar. `siblingsOf` then returns `undefined`, so `encoding.read` and `encoding.write` get no siblings even though the field's own value came from the defaulted object. The same mismatch shows up inside `listRows`, `mapRows` and `unionRows`, whose `held()` also substitutes defaults. `values(path)` should return `held()` when `p === path`.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/compoundRows.ts
- size: line
- cause: `inside` excludes the compound's own path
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
