# ui.components.part3 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38` by static source inspection.

## Findings

### [Low] Fit scopes ignore changes that enable or disable the shared scale stage

`packages/ui/src/components/FitLabel/fitScale.ts:210` creates the stage from initial options only. Later renders can configure an existing stage, but cannot create or detach one as options appear or disappear. A mounted scope can therefore keep using its old scaling mode after a caller switches the option.
