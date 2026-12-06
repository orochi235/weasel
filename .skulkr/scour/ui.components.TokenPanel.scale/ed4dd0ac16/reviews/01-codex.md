# ui.components.TokenPanel_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] The scale domain can expand during the drag it is meant to hold steady

`packages/ui/src/components/TokenPanel/Scale.tsx:126` computes a fresh fit from the live token amounts, and line 129 continues applying it whenever it expands beyond the saved limits. Dragging the largest amount upward can enlarge the track's domain during the same gesture. The displayed thumb and value mapping then shift under the pointer despite the captured range.
