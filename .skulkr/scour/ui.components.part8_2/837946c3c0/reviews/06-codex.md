# ui.components.part8_2 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Removing seek support during a drag can leave playback in its held state

`packages/ui/src/components/SpanStrip/useSpanSeek.ts:25` cancels the pointer session when the callback disappears. Cancellation at line 58 tries to release through the latest callback, which is now absent. A consumer that paused playback on the earlier held notification gets no matching release.
