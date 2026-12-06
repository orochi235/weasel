# prefs_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked store opening and sharing, snapshots and writes, source and scope handling, and presentation helpers.

## Findings

- **Saving a nonempty custom list or map can fail when it has no item schema** (medium). `packages/prefs/src/storeWrites.ts:16` and line 22 recursively encode collection entries without checking whether the leaf declares an item. The encoder then reads `kind` from the missing item and throws before writing the preference. This is the write path, distinct from the existing failure in stored-value repair.
