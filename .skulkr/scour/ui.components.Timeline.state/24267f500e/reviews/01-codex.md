# ui.components.Timeline_3 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Keyboard keyframe edits can stay suppressed after pointer release outside the window

`packages/ui/src/components/Timeline/timelineState.ts:143` retains pointer IDs and clears them only on pointer events delivered to the same window at lines 144–150. When focus moves to another window and the release is delivered there, the original timeline can retain a held ID. Arrow and deletion commands remain suppressed at lines 152–155 until a matching pointer event arrives.
