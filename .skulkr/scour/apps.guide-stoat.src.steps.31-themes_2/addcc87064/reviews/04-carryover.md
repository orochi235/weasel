# Carry-over review: apps.guide-stoat.src.steps.31-themes

> Dealt by skulkr from a review of `apps.guide-stoat.src.steps.31-themes`: the findings below are those in this part's files.

## Scope and snapshot

- Area: `apps.guide-stoat.src.steps.31-themes` (guide chapter 31-themes), file `apps/guide-stoat/src/steps/31-themes/connect.ts` and `apps/guide-stoat/src/steps/31-themes/link.ts`.
- Snapshot: `13589236311870eab1e9e5a4afb62f2d2110f5d5` (main), clean working tree.
- Kind: **targeted carry-over findings**, not a saturation review. Fix run 1705 (Chapter 35-forge, branch scour1705-35-forge-repair, tip f6569c8094) fixed these defects in its own chapter and saw the same code here; each instance below was confirmed by reading this chapter on main. No multi-pass loop was run, so this report says nothing about what else the area holds.

## Pass ledger

| Pass | Focus | New | Cumulative | Streak |
|---|---|---|---|---|
| 1 | Carry-over: confirm Chapter 35's D18/D20 siblings in this chapter | 1 | 1 | 0 |

Stop reason: targeted carry-over, one pass by design.

## Findings index

| ID | Location | Summary | Severity | Evidence |
|---|---|---|---|---|
| F1 | apps/guide-stoat/src/steps/31-themes/connect.ts:90 | A connection dropped on a touching or overlapping box records an undrawn, unpickable link | medium | confirmed by reading |

## Findings

### F1: a connection dropped on an overlapping box writes a link with no line

- **Location:** `apps/guide-stoat/src/steps/31-themes/connect.ts:90` (the connect action's `onEnd`); the line it would draw is `linkPath` in `apps/guide-stoat/src/steps/31-themes/link.ts`, whose `endsOf` returns `null` when the two boxes touch or overlap (`a.share + b.share < 1 ? … : null`).
- **Trigger:** place two boxes so they touch or overlap, select one, drag from its connection handle, and let go over the other.
- **Observed:** `if (to) addLink(scene, from, to)` writes the link node with no check, so the scene gains a link whose `derivePath` (`linkPath`) answers `null`: nothing draws it and nothing can pick or select it, yet it is saved, counted, and undoable as an entry the user cannot see.
- **Expected:** the drop writes nothing when the link would have no line (a `canLink` guard over `linkDraws(worldPose(from), worldPose(to))`), as fix run 1705 did for Chapter 35 (e1935d73a8, 2026-12-25, defect apps.guide-stoat.src.steps.35-forge D20). A link whose boxes are later moved together may still go undrawn and return when they part.
- **Severity:** medium (an invisible, unselectable node written to the document).
- **Evidence:** confirmed by reading main at 13589236311870eab1e9e5a4afb62f2d2110f5d5: this chapter's `link.ts` has the overlap rule and its `connect.ts` has no `canLink`/`linkDraws`.


