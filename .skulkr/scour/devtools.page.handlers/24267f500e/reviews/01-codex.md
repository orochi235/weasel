# devtools.page_1 single-pass review

Reviewed the eight-file area at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Canvas inspection subscriptions, trace continuity, history, and change notices | 1 |

## DEVTOOLSPAGE1-01 · P3 · A canvas can retain its old Devtools label after it moves

The label observer at `packages/devtools/src/page/canvasSubscribe.ts:83` observes attribute changes only. Moving a still-registered canvas under a differently labeled ancestor changes its derived name without changing any attributes. No label notice is sent for the move itself, so the canvas picker can show the old name until another update refreshes it.

Static review only. Stopped after one pass.
