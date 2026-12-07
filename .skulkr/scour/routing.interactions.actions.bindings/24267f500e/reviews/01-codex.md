# routing.interactions.actions_1 single-pass review

Reviewed Weasel main at `f5edabf4c197303c561114fba87afef86833d4ed`. The static pass focused on action scope, dependency selection, binding overrides, and shortcut presentation.

## Findings

- **Equivalent nested parameters can hide a variant's shortcut** (existing ledger finding, still present). `packages/routing/src/interactions/actions/actionShortcuts.ts:109` compares each parameter with strict equality. A binding and a variant can hold separate objects with equivalent nested values and fail this check, leaving the variant without its shortcut chip.
- **A node's own action list can include an action muted by an ancestor** (existing ledger finding, still present). `packages/routing/src/interactions/actions/ActionsProvider.tsx:180` checks only the local mute set. This can leave an action visible to a caller listing local actions even when scope resolution suppresses it.

No new distinct finding confirmed in this pass.
