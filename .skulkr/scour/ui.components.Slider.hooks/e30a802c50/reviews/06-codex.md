# ui.components.Slider_4 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of slider gestures, hold handling, and geometry hooks.

## Findings

### [Medium] A drag that returns to its starting value leaves preview consumers without an edit-ending callback

`packages/ui/src/components/Slider/useThumbDrags.ts:20` tracks both value equality and whether a preview was emitted, but its normal-release branch at line 23 ignores the preview flag when the values match. Moving a thumb away and back emits live input and then neither commits nor cancels on release. A consumer that keeps a draft or edit transaction open until either callback can be left in its editing state.
