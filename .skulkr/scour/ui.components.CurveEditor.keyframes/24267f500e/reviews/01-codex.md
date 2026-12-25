# ui.components.CurveEditor_3 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on layer dispatch and gesture lifetime, keyframe editing, and undo snapshots.

## Findings

- **Undo cannot restore a layer whose previous value was undefined** (existing ledger finding, still present). `packages/ui/src/components/CurveEditor/useLayerHistory.ts:40` records every layer's state in the snapshot. The restore check at line 50 treats a recorded undefined value as a missing entry and skips it. Undo can therefore leave the edited layer populated and continue to an older step.

No new distinct finding confirmed in this pass.
