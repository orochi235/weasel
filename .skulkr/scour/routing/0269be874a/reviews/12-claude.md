# routing — blind review findings

## A menu def released (or defined) while the host is in use notifies nobody, so the open menu and `has()` readers go stale
- where: packages/routing/src/menus/menuHost.ts:96 (hostOver → define / its release)
- scenario: a tool declares a menu via `useMenus`, the user opens it, then the tool unmounts or the active tool switches (its `useMenus` effect releases the def). `define`'s release splices the def out of `store.defs` but neither closes `store.open` nor emits, so the menu stays on screen with rows from a def that no longer exists (their `run` triggers actions that may be unregistered and now do nothing). Likewise chrome that renders a menu button from `host.has({ menu })` and subscribes to the host never hears that a def appeared or went away, so the button keeps its old enabled state until some unrelated open/close emits. Should: emit on define/release (and close or re-resolve an open menu whose def was released).
- evidence: read
- severity: low
- fix: packages/routing/src/menus/menuHost.ts
- size: function
- cause: define/release mutate store without emitting
- confidence: likely

## Unmounting the last writer clears the shared selection even while another live publisher still holds a non-empty selection
- where: packages/routing/src/ambient/SelectionContext.tsx:126 (usePublishSelection unmount cleanup)
- scenario: two canvases under one `<SelectionContextProvider>`; canvas B publishes `[b1]`, then canvas A publishes `[a1]` (last writer). A unmounts. The cleanup sees the slot still equals A's selection and no other held value equals it, so it calls `publishSelection([])`. B is still mounted with `[b1]` selected, but its publish effect never refires (its `serialized` did not change), so the status bar / palette reads an empty selection while B has one selected. `heldOf` knows B's live selection (as a string) but only uses it to skip clearing, never to restore. Should: fall back to a remaining live publisher's selection (keep ids/kinds in `held`, not just the serialization).
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: held map stores only serialized strings, so nothing can be republished
- confidence: likely

## `mergeMenuDefs` takes `when` from a later contribution, contrary to its doc
- where: packages/routing/src/menus/pickMenu.ts:42 (mergeMenuDefs)
- scenario: an ambient def `{ id: 'ctx' }` with no `when` (opened from chrome only, per `MenuDef`'s doc) and a tool's def `{ id: 'ctx', when: { bodyTarget: 'node' } }`. The doc says "The first def of an id supplies the schema's name and the def's `when`", so the merged menu should stay chrome-only; the code (`if (!prev.def.when && def.when) prev.def.when = def.when`) adopts the tool's `when`, so a right-click on a node opens the merged menu. One of the doc and the code is wrong; they answer the question two ways.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/pickMenu.ts
- size: line
- cause: doc/code disagree on which def supplies `when`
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
