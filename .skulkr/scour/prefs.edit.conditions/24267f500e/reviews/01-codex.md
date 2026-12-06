# prefs.edit_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked condition row and group edits, draft and history persistence, layout operations, node origins, and schema kind metadata.

## Findings

- **Reopening a draft can lose edits to an attribute that also contains a function** (medium, existing ledger finding, still present). `packages/prefs/src/edit/draft.ts:103` stores such an attribute as a reference to the source attribute before walking its ordinary data fields. When the draft reopens, the source attribute is restored as a whole, so edited labels or other serializable fields inside it can revert.

No new distinct finding confirmed in this pass.
