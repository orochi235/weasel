# Carry-over review: apps.guide-stoat.src.steps.23-containers

> Dealt by skulkr from a review of `apps.guide-stoat.src.steps.23-containers`: the findings below are those in this part's files.

## Scope and snapshot

- Area: `apps.guide-stoat.src.steps.23-containers` (guide chapter 23-containers), file `apps/guide-stoat/src/steps/23-containers/connect.ts`.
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
| F1 | apps/guide-stoat/src/steps/23-containers/connect.ts:109 | A modified click on the connection handle is claimed and dropped | low | confirmed by reading |

## Findings

### F1: the connection handle's click binding matches only an unmodified press

- **Location:** `apps/guide-stoat/src/steps/23-containers/connect.ts:109` (click binding); the drag binding beside it at `apps/guide-stoat/src/steps/23-containers/connect.ts:108` names only `SNAP_ROLE_MODS`.
- **Trigger:** select a box so its connection handle shows, then Shift-click (or click with any modifier the bindings do not name) on the handle.
- **Observed:** the handle's surface claims every press on its layer (`eligibility: { claimed: true }`, `apps/guide-stoat/src/steps/23-containers/connect.ts:102`), but `{ kind: 'click', target }` names no `mods`, and a spec naming no mods matches only an unmodified input (CLAUDE.md, dispatcher notes). The modified click is claimed, no binding takes it, and it is dropped with a development warning — the very warning `grabHandleAction` exists to absorb. A drag with a modifier outside the snap roles is likewise claimed and dropped.
- **Expected:** both handle bindings take `mods: ANY_MODS`, as Chapters 30, 31, 32, and 36 already do and as fix run 1705 did for Chapter 35 (b3dad3205f, 2026-12-25, defect apps.guide-stoat.src.steps.35-forge D18).
- **Severity:** low (a dev warning and a swallowed press; no data change).
- **Evidence:** confirmed by reading main at 13589236311870eab1e9e5a4afb62f2d2110f5d5; same lines as Chapter 35's pre-fix `connect.ts`.


