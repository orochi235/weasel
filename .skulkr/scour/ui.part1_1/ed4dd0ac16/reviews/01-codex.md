# ui.part1_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] DOM focus scopes misread focus in another browsing realm

`packages/ui/src/createDomFocusScope.ts:53` reads the correct owner document, but line 56 checks its active element against the module's global `HTMLElement`. A root supplied from a same-origin iframe can have a focused child that fails that check. Focus tracking and subsequent Tab traversal can then behave as though nothing in the scope holds focus.
