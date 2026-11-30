## A debug flag set to `0` or `false` turns tracing on for the no-argument check instead of off
- where: packages/routing/src/dlog.ts:39 (read)
- scenario: `localStorage.setItem('weasel.debug', 'false')` (or `'0'`), the usual way to switch a flag off → `read()` treats the value as a namespace list `{'false'}`, so `isDebugEnabled()` (no namespace, the legacy global check) returns `true` because `set.size > 0`. The value also stops the loop, so a `weaseldraw.debug` value set alongside is never read. Should read as off.
- evidence: read
- severity: low
- fix: packages/routing/src/dlog.ts
- size: line
- cause: off-values not recognized
- confidence: sure

## mergeMenuDefs takes `when` from a later def, which its doc says comes from the first def
- where: packages/routing/src/menus/pickMenu.ts:44 (mergeMenuDefs)
- scenario: an ambient def `{ id: 'ctx', menu }` with no `when` (opened only by id from chrome) plus a tool's def `{ id: 'ctx', when: { bodyTarget: 'node' }, menu }` → while that tool is active, the merged menu adopts the tool's `when`, so a right-click on a node opens the ambient chrome menu as well. The doc says "The first def of an id supplies the schema's name and the def's `when`", so either the code or the doc has the wrong answer to which def decides.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/pickMenu.ts
- size: line
- cause: code and doc disagree
- confidence: sure

## Two callers of useContributions mounting together seed focus last-mount-wins, not first-mount-wins
- where: packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount sync)
- scenario: two components under one `ActiveToolContext`, each calling `useContributions` with a different `focused`, mount in the same commit → both renders see `ctx.active === null`, so both record `sync: true`, and both mount effects call `ctx.setActive(opts.focused)`. Effects run children-first then in sibling order, so the last effect's id wins. The option's doc promises "First-mount-wins against the shared `ActiveToolContext`". The effect never rechecks `ctx.active` before writing.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/useContributions.ts
- size: line
- cause: unseeded check made at render, not rechecked when the effect writes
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

<!-- done: 3 findings, files read: 35 -->
