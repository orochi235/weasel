# Findings: routing (blind reviewer)

## Choosing a union's already-selected variant in a menu resets all of its fields to the variant's defaults
- where: packages/routing/src/menus/compoundRows.ts:166 (unionRows)
- scenario: a union leaf holds `{ type: 'circle', radius: 12 }`; the user opens its submenu and clicks the checked "Circle" radio row (to confirm it, or by accident). `run` calls `onChange(path, prefVariantDefault(leaf, 'circle'))`, and `prefVariantDefault` (prefs-schema/src/union.ts:29) builds the variant's default from the schema alone, so the stored value becomes `{ type: 'circle', radius: <default> }` and the user's edits are lost. It should do nothing when `v` is the current variant, as re-picking the checked option of an enum writes the same value and changes nothing.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: line
- cause: radio run does not check whether the variant is already held
- confidence: sure

## mergeMenuDefs takes a later contribution's `when` when the first def has none, though its doc says the first def supplies it
- where: packages/routing/src/menus/pickMenu.ts:42 (mergeMenuDefs)
- scenario: chrome declares menu `node` with no `when`, so it opens only by id (types.ts: "A def without `when` is opened only by id, from chrome"). A tool then contributes to the same id with `when: { bodyTarget: 'node' }`. The merged menu takes that `when`, so a right-click on a node now opens the whole merged menu, chrome rows included. The doc comment above says "The first def of an id supplies the schema's name and the def's `when`". Code and doc give two answers; one of them has to change.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/pickMenu.ts
- size: line
- cause: doc/code disagree on which def's `when` wins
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
