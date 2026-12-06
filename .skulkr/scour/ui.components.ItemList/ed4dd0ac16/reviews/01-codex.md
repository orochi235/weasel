# ui.components.ItemList — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of row input, focus, rendering, and cut edits.

## Findings

### [Medium] Releasing a cut drag can overwrite newer controlled cuts

`packages/ui/src/components/ItemList/cutDrag.tsx:75` captures the whole cuts array at gesture start. The preview and final change are computed from that array and the release emits a complete replacement at line 92. If the owner changes a different cut while the gesture is open, releasing a moved cut restores that other cut to its obsolete state. The documented edit contract preserves every other cut.
