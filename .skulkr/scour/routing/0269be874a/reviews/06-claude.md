# Findings: routing

## useElementSize renders 0 × 0 for a commit whenever its store is rebuilt, and on first mount even with `beforePaint`
- where: packages/routing/src/viewport/useElementSize.ts:71 (useElementSize / elementSizeStore)
- scenario: a caller flips `options.beforePaint`, or passes a fresh `RefObject` (e.g. a callback-built ref object) → `useMemo` builds a new store whose `size` starts at `UNMEASURED`; `useSyncExternalStore` reads the new store's `get` during render and commits `{0, 0}`. The layout-effect `sync()` is a no-op because `changed` is still null (subscribe runs in the passive phase), so the element is measured only after subscribe, a commit (and usually a paint) later. A canvas sized from this draws at 0 × 0 for a frame although the element never changed size. The same path makes the first mount paint 0 × 0 even with `beforePaint: true`, which promises the frame it resized in paints it. Expected: measure in `get`/`sync` when the ref already holds an element, or carry the previous size into the new store.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/useElementSize.ts
- size: function
- cause: store starts unmeasured; layout-time sync gated on subscription
- confidence: likely

## A released menu def leaves its open menu on screen with stale rows
- where: packages/routing/src/menus/menuHost.ts:96 (hostOver → define / release)
- scenario: a component calls `useMenus(defs, toolId)` and the user opens that menu; the component unmounts (or `defs` changes identity) while the menu is open → the release splices the def out of `defs` but neither closes `store.open` nor emits, so the renderer keeps showing entries whose `run` closures trigger actions of a scope that is gone. `define` likewise adds without notifying. Expected: a release whose def produced the open menu closes it (or re-resolves and emits).
- evidence: read
- severity: low
- fix: packages/routing/src/menus/menuHost.ts
- size: function
- cause: define/release never touch the open menu or listeners
- confidence: likely

## mergeMenuDefs takes `when` from a later def, contrary to its doc
- where: packages/routing/src/menus/pickMenu.ts:44 (mergeMenuDefs)
- scenario: two defs share id `m`; the first (ambient) has no `when`, the second (tool's) has `{ bodyTarget: 'node' }` → the merged menu answers right-clicks on nodes. The docstring says "The first def of an id supplies the schema's name and the def's `when`", so a reader expects a chrome-only (id-opened) menu. One of the two is wrong; the code line `if (!prev.def.when && def.when) prev.def.when = def.when` and the doc answer the question two ways.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/pickMenu.ts
- size: line
- cause: doc/code mismatch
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
