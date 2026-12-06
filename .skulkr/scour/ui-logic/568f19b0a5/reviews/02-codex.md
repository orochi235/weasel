# ui-logic single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on button layout, focus and control access, and shared measurement helpers.

## Findings

- **A zero-valued button decoration can disappear** (existing ledger finding, still present). `packages/ui-logic/src/button.ts:39` and line 41 treat decorations as present only when they are truthy. A target using the renderable number zero as a leading or trailing decoration omits it from both layout and drawing.

No new distinct finding confirmed in this pass.
