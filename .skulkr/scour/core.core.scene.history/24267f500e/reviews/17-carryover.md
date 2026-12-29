# Carry-over review: core.core.scene.history

## Scope and snapshot

- Area: `core.core.scene.history`, which holds `packages/core/src/core/scene/insertLayer.ts`. The defect's path also runs through `packages/core/src/canvas/deps/insertSite.ts` (area `core.canvas.deps_*`) and `packages/editing/src/deps/insert.ts`; it is filed here because `insertLayerOf` is the rule that answers the wrong layer.
- Snapshot: `13589236311870eab1e9e5a4afb62f2d2110f5d5` (main), clean working tree. None of the cited files differ from 30d2555826.
- Kind: **targeted carry-over finding**, not a saturation review. Fix run 1705 (Chapter 35-forge, branch scour1705-35-forge-repair, tip f6569c8094) worked around this in its own chapter (9f873b57ca, 2026-12-25, defect apps.guide-stoat.src.steps.35-forge D14) and saw that the cause is in the kit. Confirmed by reading main. No multi-pass loop was run, so this report says nothing about what else the area holds.

## Pass ledger

| Pass | Focus | New | Cumulative | Streak |
|---|---|---|---|---|
| 1 | Carry-over: Chapter 35's D14, traced to the kit's insert-layer rule | 1 | 1 | 0 |

Stop reason: targeted carry-over, one pass by design.

## Findings index

| ID | Location | Summary | Severity | Evidence |
|---|---|---|---|---|
| F1 | packages/core/src/core/scene/insertLayer.ts:8 | Off every page, the kit's insert places a node by `insertLayerOf`, ignoring the layer the covering `insert` dep's `layer()` names | medium | confirmed by reading |

## Findings

### F1: an insert off every page ignores the covering insert dep's `layer()`

- **Location:** `packages/core/src/core/scene/insertLayer.ts:8-11` (`insertLayerOf`: first unlocked and shown layer, else first unlocked, else first); reached from `packages/core/src/canvas/deps/insertSite.ts:32` (`siteIn(sc, null)` — the top of the tree, which is where an insert off every page lands) through the kit's insert dep, `packages/editing/src/deps/insert.ts:158-161` (`site()` calls `insertSite` with no layer of its own) and `:172` (`nodeFor` takes `layer` from that site). The same dep's `layer()` at `:229` also answers `site().layer`.
- **Trigger:** in a guide chapter whose document has `systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }]` and whose `BoxInsert` covers the kit's dep with `layer: () => 'boxes'` while handing non-box kinds to `below()?.commit` (e.g. `apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:26` and `:30` on main), unlock the backdrop layer in the tree panel, then drop an image on the pasteboard (off every page).
- **Observed:** the covered kit dep places the node with `insertSite` → `siteIn(sc, null)` → `insertLayerOf(sc)`, which answers `backdrop` (the first unlocked, shown layer), so the image lands on the backdrop layer — the layer for what lies under the pages — although the `insert` dep in force names `boxes` as its layer. Readers that trust `deps.insert.layer()` (`packages/core/src/interactions/actions/planeInput.ts:62`, `packages/path-tools/src/pen/penTargets.ts:203`) and the commit disagree about where the node goes. With `boxes` locked, the kit dep instead picks the backdrop for an image while a box insert throws on the locked layer.
- **Expected:** a top-level insert lands on the layer the `insert` dep in force names (the covering dep's `layer()`), or the kit's placement gives a covering dep a way to state its layer that the covered dep's commit honors; a locked target layer declines the insert rather than falling through to another layer. Chapter 35 now works around it by re-layering in the same batch (`onBoxes` in 9f873b57ca) and declining every insert while `boxes` is locked; the other 12 chapters with the same document and cover still show it: 23-containers, 25-followers, 26-text, 27-clipboard, 28-menus, 30-kit, 31-themes, 32-editor, 36-large, 40-export, 46-chart, 47-diagram (each has `id: 'backdrop', locked: true` in `document.ts` and both `layer: () => 'boxes'` and `below()?.commit` in `BoxInsert.tsx`). Fixing it in the kit makes Chapter 35's workaround removable.
- **Severity:** medium (a node written to the wrong layer, beneath the pages, in 12 consumers; reversible by hand).
- **Evidence:** confirmed by reading main; not run (no browser or tests on this machine for this task). Chapter 35's fix commit message records the observed behavior.
