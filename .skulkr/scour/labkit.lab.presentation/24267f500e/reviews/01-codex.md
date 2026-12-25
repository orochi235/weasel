# labkit.lab.part2_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked lab startup, focus and command routing, presentation and still lifecycle, snapshots, and panel and workspace state.

## Findings

- **A still can report readiness before a late clock has painted the requested frame** (low). `packages/labkit/src/lab/still.ts:104` starts a single readiness countdown once fonts load. Clock registrations can subsequently pause or advance a clock, but the callbacks neither restart that countdown nor clear the ready state. A poster capture waiting on the ready class can therefore run before a trial whose clock registers late has rendered the requested time.

The ledger already records the separate presentation clock-readiness issue in the embed protocol.
