# ui.components.ToolbarDock — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Releasing a toolbar drag can overwrite a newer layout

`packages/ui/src/components/ToolbarDock/useDockDrag.ts:135` derives a whole replacement layout on each pointer move. Release at line 145 commits the saved replacement without checking the current layout. If the owner updates another toolbar between the last move and release, that unrelated update can be overwritten.
