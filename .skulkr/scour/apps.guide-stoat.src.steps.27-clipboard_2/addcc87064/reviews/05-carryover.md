# Carry-over review: apps.guide-stoat.src.steps.27-clipboard

> Dealt by skulkr from a review of `apps.guide-stoat.src.steps.27-clipboard`: the findings below are those in this part's files.

## Scope and snapshot

- Area: `apps.guide-stoat.src.steps.27-clipboard` (guide chapter 27-clipboard), file `apps/guide-stoat/src/steps/27-clipboard/connect.ts` and `apps/guide-stoat/src/steps/27-clipboard/link.ts`.
- Snapshot: `13589236311870eab1e9e5a4afb62f2d2110f5d5` (main), clean working tree.
- Kind: **targeted carry-over findings**, not a saturation review. Fix run 1705 (Chapter 35-forge, branch scour1705-35-forge-repair, tip f6569c8094) fixed these defects in its own chapter and saw the same code here; each instance below was confirmed by reading this chapter on main. No multi-pass loop was run, so this report says nothing about what else the area holds.

## Pass ledger

| Pass | Focus | New | Cumulative | Streak |
|---|---|---|---|---|
| 1 | Carry-over: confirm Chapter 35's D18/D20 siblings in this chapter | 2 | 2 | 0 |

Stop reason: targeted carry-over, one pass by design.

## Findings index

| ID | Location | Summary | Severity | Evidence |
|---|---|---|---|---|
| F1 | apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 | A modified click on the connection handle is claimed and dropped | low | confirmed by reading |
| F2 | apps/guide-stoat/src/steps/27-clipboard/connect.ts:84 | A connection dropped on a touching or overlapping box records an undrawn, unpickable link | medium | confirmed by reading |

## Findings

### F1: the connection handle's click binding matches only an unmodified press

- **Location:** `apps/guide-stoat/src/steps/27-clipboard/connect.ts:116` (click binding); the drag binding beside it at `apps/guide-stoat/src/steps/27-clipboard/connect.ts:115` names only `SNAP_ROLE_MODS`.
- **Trigger:** select a box so its connection handle shows, then Shift-click (or click with any modifier the bindings do not name) on the handle.
- **Observed:** the handle's surface claims every press on its layer (`eligibility: { claimed: true }`, `apps/guide-stoat/src/steps/27-clipboard/connect.ts:109`), but `{ kind: 'click', target }` names no `mods`, and a spec naming no mods matches only an unmodified input (CLAUDE.md, dispatcher notes). The modified click is claimed, no binding takes it, and it is dropped with a development warning — the very warning `grabHandleAction` exists to absorb. A drag with a modifier outside the snap roles is likewise claimed and dropped.
- **Expected:** both handle bindings take `mods: ANY_MODS`, as Chapters 30, 31, 32, and 36 already do and as fix run 1705 did for Chapter 35 (b3dad3205f, 2026-12-25, defect apps.guide-stoat.src.steps.35-forge D18).
- **Severity:** low (a dev warning and a swallowed press; no data change).
- **Evidence:** confirmed by reading main at 13589236311870eab1e9e5a4afb62f2d2110f5d5; same lines as Chapter 35's pre-fix `connect.ts`.

### F2: a connection dropped on an overlapping box writes a link with no line

- **Location:** `apps/guide-stoat/src/steps/27-clipboard/connect.ts:84` (the connect action's `onEnd`); the line it would draw is `linkPath` in `apps/guide-stoat/src/steps/27-clipboard/link.ts`, whose `endsOf` returns `null` when the two boxes touch or overlap (`a.share + b.share < 1 ? … : null`).
- **Trigger:** place two boxes so they touch or overlap, select one, drag from its connection handle, and let go over the other.
- **Observed:** `if (to) addLink(scene, from, to)` writes the link node with no check, so the scene gains a link whose `derivePath` (`linkPath`) answers `null`: nothing draws it and nothing can pick or select it, yet it is saved, counted, and undoable as an entry the user cannot see.
- **Expected:** the drop writes nothing when the link would have no line (a `canLink` guard over `linkDraws(worldPose(from), worldPose(to))`), as fix run 1705 did for Chapter 35 (e1935d73a8, 2026-12-25, defect apps.guide-stoat.src.steps.35-forge D20). A link whose boxes are later moved together may still go undrawn and return when they part.
- **Severity:** medium (an invisible, unselectable node written to the document).
- **Evidence:** confirmed by reading main at 13589236311870eab1e9e5a4afb62f2d2110f5d5: this chapter's `link.ts` has the overlap rule and its `connect.ts` has no `canLink`/`linkDraws`.


