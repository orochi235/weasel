# ui.components.Keycaps_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of bank grouping and diagram rendering, visibility, and marks.

## Findings

### [Low] A dark tint can make the held key's legend unreadable

`packages/ui/src/components/Keycaps/KeyDiagram.tsx:18` permits an arbitrary color source for the tint. `packages/ui/src/components/Keycaps/KeyDiagram.module.css:77` uses the resolved tint as the held face's background and line 87 forces dark ink on every tinted held face. A dark tint can make a key's legend effectively disappear while the user holds it.
