# ui.components.part10_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Zero-rate playback can show as playing and keep requesting frames

`packages/ui/src/components/Transport/useTimelinePlayback.ts:8` treats an unpaused zero-rate handle below its end as advancing. The reported rate is zero but the hook still marks the transport playing and requests another frame on every callback at lines 25–28, while the playhead stays fixed.
