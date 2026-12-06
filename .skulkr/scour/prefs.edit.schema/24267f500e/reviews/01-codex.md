# prefs.edit_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked schema copy, move, removal and renaming, value-path rebasing, serialization and submission snapshots, and unplaced settings.

## Findings

- **Duplicating a settings group can leave its controls tied to the original group's switch** (low). `packages/prefs/src/edit/schemaCopy.ts:105` copies a group under a new key without rebasing root-relative conditions inside it. When a condition names a setting within the original group by its full path, the cloned control still responds to that original setting. A condition using the copy's own switch would produce a different result.
