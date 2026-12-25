# theme.engine single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on axis dependencies, token selection, and how alias targets are emitted across variants.

## Findings

- **A DTCG alias can still point into the wrong type group on a non-mode axis** (existing alias finding, narrowed). `packages/theme/src/engine/emit/dtcg.ts:58` now resolves the target's type for the selected variant, and line 91 checks whether the alias must vary by mode. The non-mode combinations at line 120 are still chosen from the source token's own branches. An otherwise constant alias can therefore stay in the base layer with the target's default type-group path even when the target moves to another type group under a non-mode override.
- **The old dependency scan through description text no longer matches main.** `packages/theme/src/engine/deps.ts:30` excludes descriptions from traversal.

No new distinct finding confirmed in this pass.
