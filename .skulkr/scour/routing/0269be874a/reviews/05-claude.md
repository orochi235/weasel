# Findings: routing

## Two hosts first-mounting under one unseeded ActiveToolContext both seed it; the last effect wins, not the first mount
- where: packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount sync)
- scenario: two `useContributions` callers (two canvases under one `<WeaselProvider>`, or `useTools` in siblings) mount in the same commit with `ctx.active === null` and different `focused` defaults. Each captures `sync: true` at first render (both see `ctx.active === null`), and each post-commit effect calls `ctx.setActive(opts.focused)` unconditionally. Effects run in tree order, so the later sibling's tool overwrites the earlier one's, and the first host rendered its own `focused` on first paint and then flips. The documented "first mount wins; subsequent mounts respect whatever the context holds" (useTools.ts:169) should leave the first mount's tool active.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/useContributions.ts (re-check `ctx.active`/seed through a context-level "seed if unseeded" in the effect), possibly packages/routing/src/interactions/actions/activeToolContext.tsx
- size: function
- cause: unseeded check made at render, write made unconditionally in effect
- confidence: likely

## Changing `beforePaint` (or the ref object) renders the caller at 0 × 0 before re-measuring
- where: packages/routing/src/viewport/useElementSize.ts:77 (useElementSize)
- scenario: a caller toggles `options.beforePaint`. `useMemo` builds a new store whose `size` starts at `UNMEASURED`; `useSyncExternalStore` reads `store.get()` during that render and returns `{ width: 0, height: 0 }` for an element that is still mounted and sized. Only after the new subscription's `follow()` measures does it re-render with the real size, so a canvas sized from this hook is cleared/collapsed for a frame. Expected: the size carries over (or the new store measures the ref's current element on creation).
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/useElementSize.ts
- size: line
- cause: store state reset on option change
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
