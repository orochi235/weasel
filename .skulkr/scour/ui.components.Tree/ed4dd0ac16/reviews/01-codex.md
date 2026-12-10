# ui.components.Tree — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Focused disabled rows still dispatch the consumer's key commands

`packages/ui/src/components/Tree/Tree.tsx:124` forwards the key hook to the row handler, and `treeRowKeys.ts:27` calls it unconditionally once the event is on the row target. A disabled but focusable row can still run a consumer action bound through that hook, such as a rename command.
