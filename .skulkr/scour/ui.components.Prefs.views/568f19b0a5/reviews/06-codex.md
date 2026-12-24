# ui.components.Prefs.part1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of preferences control rendering, draft state, tab selection, and navigation.

## Findings

### [Low] A returning conditional tab can reopen without user input

`packages/ui/src/components/Prefs/GroupTabs.tsx:33` remembers the last picked ID. At line 35 the uncontrolled strip falls back visually when that tab disappears, but keeps the missing ID in state. If a condition later restores the tab, it becomes selected again and replaces the visible fallback panel even when the user has already started working there.
