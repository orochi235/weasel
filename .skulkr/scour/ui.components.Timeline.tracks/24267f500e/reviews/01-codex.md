# ui.components.Timeline_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] The time ruler exposes no keyboard equivalent for seeking

`packages/ui/src/components/Timeline/TimeRuler.tsx:104` renders the seek surface with a pointer handler and no keyboard operation or focus target. In a timeline configured without a transport, the ruler still supports pointer scrubbing but keyboard users cannot use it to set the playhead.
