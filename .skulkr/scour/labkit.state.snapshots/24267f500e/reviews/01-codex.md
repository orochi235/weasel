# labkit.state_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked store and record operations, snapshots and undo, persistence hooks, view normalization, and trial panel cleanup.

## Findings

- **Loading a snapshot can let trial edits mutate the saved copy** (medium). `packages/labkit/src/state/snapshots.ts:35` assigns the snapshot's state directly to the live trial when no deserializer is configured. A trial that subsequently mutates a nested state object in place also changes the snapshot held in memory. Loading the same snapshot again can then return the edited value instead of the saved value. The save path had cloned that state, so the alias is introduced on load.
