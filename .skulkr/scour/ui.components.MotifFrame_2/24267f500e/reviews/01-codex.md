# ui.components.MotifFrame_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of motif rendering and shared heading contracts.

## Findings

### [Low] The rule motif exposes decorative lines as structural separators

`packages/ui/src/components/MotifFrame/motifs/rule.tsx:26` and line 33 insert native horizontal rules inside the heading layout solely to paint lines flanking the title. Both have their native separator semantics. In the untitled form with inline controls, they are also exposed in the ordinary content sequence, creating two structural stops for decoration within a single section.
