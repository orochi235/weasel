# ui.components.SwatchStrip — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] An unavailable palette can reopen while the user is using its fallback

`packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:99` retains the uncontrolled palette ID after line 101 switches the display to a fallback. If the original palette returns during an update, the strip silently switches back and replaces the swatches the user was browsing.
