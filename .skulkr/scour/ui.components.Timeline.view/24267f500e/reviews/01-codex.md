# ui.components.Timeline_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Disabling the timeline during a scrub can still allow Escape to seek

`packages/ui/src/components/Timeline/Timeline.tsx:151` switches the ruler to a no-op seek handler when edits are held. The already-running scrub remains open, and its Escape branch in `TimeRuler.tsx:69` invokes the `onSeek` it captured at press time. A hold applied during scrubbing therefore does not prevent the old session from changing the playhead.
