# modes single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked mode transitions, journal and non-journal history, registry and subscription behavior, scoping, and shipped presets.

## Findings

- **Discarding a non-journaled soft mode can lose redo entries from before the mode opened** (medium). `packages/modes/src/historySession.ts:17` captures the opening undo stack but keeps no copy of the opening redo stack. A new edit in the mode replaces the linear redo path. Discard can remove the new edit and restore the document, but cannot put the earlier redo steps back where the user had them.
