# routing — blind review findings

## useContributions' first-mount sync is last-mount-wins when two callers mount in one commit
- where: packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount effect)
- scenario: two `useContributions` callers under one `ActiveToolContext` mount in the same commit (two canvases sharing a provider, or a canvas beside a palette host), each with a different `focused`. Both render while `ctx.active === null`, so both record `sync: true`; their effects then run in order and each calls `ctx.setActive(opts.focused)` without rechecking the slot, so the last effect's tool becomes active. The option is documented as "First-mount-wins against the shared `ActiveToolContext`": the second effect should see the slot already seeded and leave it.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useContributions.ts (recheck the context's live slot inside the effect; may need a getter on `ActiveToolContextValue` in packages/routing/src/interactions/actions/activeToolContext.tsx)
- size: function
- cause: seed decision captured at render, not re-read at commit
- confidence: likely

## usePublishSelection's unmount cleanup compares against a stale context snapshot and can wipe a newer publisher's selection
- where: packages/routing/src/ambient/SelectionContext.tsx:126 (usePublishSelection, unmount effect)
- scenario: publisher A holds `[a]`. In one batch, publisher B mounts and publishes `[b]` from its effect (a provider `setState`) while A is removed by the same render. A never re-renders with the new context value, so `ctxRef.current.selection` is still `[a]`, which equals A's `mine`; no other publisher holds `[a]`, so A calls `publishSelection([])` and overwrites B's `[b]`. The documented contract is "clears the slot on unmount unless another publisher has written it since". The cleanup should compare against the provider's live slot (what `lastSerializedRef` holds), not the context value captured at A's last render.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: reads rendered context value, not live store state
- confidence: likely

## mergeMenuDefs' doc says the first def of an id supplies `when`, but the code takes a later def's `when` when the first has none
- where: packages/routing/src/menus/pickMenu.ts:42 (mergeMenuDefs)
- scenario: an ambient def `{ id: 'ctx' }` with no `when` (chrome-only) and a tool def `{ id: 'ctx', when: { bodyTarget: 'node' } }`. The doc says the merged menu takes the first def's `when`, so it would open by id only. The code adopts the tool's `when`, so a right-click on a node opens the merged menu. One of the two is wrong; a reader relying on the doc gets a menu where they expected none.
- evidence: read
- severity: low
- size: line
- cause: doc and code disagree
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

<!-- done: 3 findings, files read: 35 -->
