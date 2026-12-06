# ui.components.MotifFrame_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of frame construction and the divider, notch, and plaque motifs.

## Findings

### [Medium] A disabled standalone frame leaves its body controls active

`packages/ui/src/components/MotifFrame/MotifFrame.tsx:101` sets a data attribute, dims the title, and passes children through unchanged at line 106. The public prop contract says the frame body takes no input while disabled and exempts specific heading slots. Without an enclosing hold supplied by another component, a native input or button in the body remains focusable and accepts edits or clicks even as the frame appears disabled.
