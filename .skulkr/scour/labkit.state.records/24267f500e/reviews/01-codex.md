# labkit.state_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked store opening, legacy migration, record binding and hydration, remote updates, and persistence providers.

## Findings

- **The snapshot menu can order the same records differently across tabs and after reload** (low). `packages/labkit/src/state/labRecordReads.ts:58` appends snapshots in remote arrival order and replaces existing ones in place. Opening the lab instead sorts by `savedAt`, and the trial's snapshot menu consumes the live array without sorting. If another tab's older snapshot arrives after a newer local save, it appears at the end until reload, when it moves to its chronological position.
