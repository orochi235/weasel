# prefs-schema_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked schema builders, action and alias definitions, numeric bounds, condition evaluation and group references, and schema traversal helpers.

## Findings

- **An alias can show the target's disabled explanation instead of its own** (low, existing ledger finding, still present). `packages/prefs-schema/src/alias.ts:51` retains the target's display metadata by default. The alias overrides several fields but never supplies its own `disabledReason`, so a user can see the target row's reason in the alias's context.

No new distinct finding confirmed in this pass.
