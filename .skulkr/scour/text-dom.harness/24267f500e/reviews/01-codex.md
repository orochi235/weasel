# text-dom_5 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on the public edit hook, session start and teardown, shortcut handling, and the edit harness.

## Findings

- **A deliberate in-editor node style rewrite can still supersede later external style changes** (existing ledger finding, narrowed). `packages/text-dom/src/useTextEdit.ts:83` starts a fresh session with no held node style, so a text-only edit no longer carries the original node style into its commit by default. After an operation rewrites the node style, `packages/text-dom/src/heldNodeStyle.ts:23` prefers the full held style over the latest host style. Later external style changes can still be lost if that held style is committed.

No new distinct finding confirmed in this pass.
