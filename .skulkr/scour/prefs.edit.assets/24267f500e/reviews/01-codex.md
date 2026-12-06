# prefs.edit_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked asset edits and references, action and bundle data, draft carry and storage, and condition-flow rendering.

## Findings

- **The condition diagram can show a path through a condition that never holds** (low). `packages/prefs/src/edit/conditionFlow.ts:98` treats an always-true inner condition as a dead end under `not` only when the inner condition drew no boxes. An `any` that contains an empty `all` and a visible comparison always holds, but it still draws the comparison. Its negation therefore gets an outgoing edge to the result even though no setting can satisfy it.
