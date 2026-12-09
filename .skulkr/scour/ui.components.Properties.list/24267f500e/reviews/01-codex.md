# ui.components.Properties.part1_3 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of property packing, span wrappers, and help rendering.

## Findings

### [Low] A property note with block children produces invalid server-rendered markup

`packages/ui/src/components/Properties/PropertyList.tsx:59` accepts arbitrary React content for a note, then line 69 renders it inside a paragraph. Passing a list or another paragraph for rich help yields markup whose browser-parsed shape differs from the React tree. Server-rendered content can then fail to hydrate at the note.
