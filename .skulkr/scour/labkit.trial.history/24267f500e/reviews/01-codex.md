# labkit.trial.part1_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked trial operations, history registration and stepping, edit and reset handling, render context, and loupe switch state.

## Findings

- **Unmounting one history consumer can disconnect a history still mounted elsewhere** (low). `packages/labkit/src/trial/trialHistory.ts:119` removes every entry equal to the departing source. If two mounted views offer the same history and one is removed, the remaining view's registration disappears too. Trial Undo and Redo can then fall back to another history or become unavailable even though the original history remains mounted.
