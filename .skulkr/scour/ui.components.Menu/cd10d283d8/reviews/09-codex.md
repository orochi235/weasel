# ui.components.Menu — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of opening, dismissal, focus, and portal integration.

## Findings

### [Low] Context-menu dismissal can pull focus away from another control

`packages/ui/src/components/Menu/ContextMenuHost.tsx:38` remembers the previously focused element and line 44 restores it whenever the menu closes. There is no ownership check at close. If focus has already moved outside while the menu remains open, a later dismissal such as resize (wired through `useDismiss.ts:10`) returns focus to the old element and interrupts work in the currently focused control.
