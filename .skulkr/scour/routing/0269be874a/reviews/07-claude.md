## A multi-variant action leaf and an `actions` leaf drop the leaf's `access` from their rows
- where: packages/routing/src/menus/resolveMenu.ts:156 (actionRows), packages/routing/src/menus/resolveMenu.ts:169 (rowsOf, `actions` case)
- scenario: a `PrefAction` leaf with `access: 'x'` naming an action that has two variants → each variant row is built by `itemOf(ctx, it, …, off)` with no `access`, so neither row carries it; a single-variant action passes `leaf.access` and its row does. Same leaf, different output by variant count. An `actions` leaf with `access` likewise passes none to its rows.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: line
- cause: option passed on one path only
- confidence: sure

## Setting `weasel.debug` to `'false'` or `'0'` turns the global debug check on
- where: packages/routing/src/dlog.ts:44 (read)
- scenario: `localStorage.setItem('weasel.debug', 'false')` (or `'0'`, `'off'`), the natural way to switch tracing off → `read` builds `set = {'false'}`, so `isDebugEnabled()` with no namespace ("is any namespace on", the legacy global flag) returns true and every caller gated on it starts tracing. Only `'1'`/`'true'`/`'*'` are recognized; their negations are taken as a namespace name.
- evidence: read
- severity: low
- size: line
- cause: off values not recognized
- confidence: sure

## A list row reads the stored list raw, ignoring `minItems`/`maxItems`' read rules
- where: packages/routing/src/menus/compoundRows.ts:91 (listRows, `held`)
- scenario: `PrefList` documents that a stored list shorter than `minItems` reads as the default and one longer than `maxItems` reads cut to it (prefs-schema `repair.ts:122`). `held` returns any stored array as-is, so a stored list of 5 under `maxItems: 3` draws 5 entry rows and a Remove submenu of 5, and Add/Remove write back from the uncut list; a list under `minItems` draws its short entries rather than the default. Holds wherever `values` is not already repaired (e.g. an action's settings form, read through `readActionSettings`).
- evidence: read
- severity: low
- size: function
- cause: list bounds not applied on read
- confidence: likely

## Releasing a menu def leaves an open menu built from it on screen
- where: packages/routing/src/menus/menuHost.ts:105 (define's release)
- scenario: a tool declares a menu with `useMenus`; the user opens it, then switches tools (or the tool unmounts) while it is open → the release splices the def out but neither closes nor notifies, so `current()` keeps returning entries whose `run` triggers the departed tool's actions until the user dismisses it.
- evidence: read
- severity: low
- size: function
- cause: release does not invalidate the open menu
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

<!-- done: 4 findings, files read: 35 -->
