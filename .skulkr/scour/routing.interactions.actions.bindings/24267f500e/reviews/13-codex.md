## A held action's release gate ignores location supplied by the live action's tuning
- where: packages/routing/src/interactions/actions/holdPreview.ts:92 (holding)
- scenario: Begin a hold through the registry without a world param, on an action whose enabled allows an unspecified point but refuses empty canvas. While the hold is down, tune the held action's world to a point on empty canvas. Release asks enabled with the unspecified point captured on entry, then the live invoker applies the tuning and runs at the empty point. Triggering the same live action through the registry checks the tuned world and refuses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release gate mixes press coordinates with release params
- confidence: sure

## Shortcut chips repeat the same punctuation keycap across equivalent spellings
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:117 (distinctShortcuts)
- scenario: Declare two Shift+bracket bindings for an action in different phases, spelling one key '[' and the other '{', as the shortcut API's documented bracket example permits. Both render as separate chips because deduplication compares folded characters. The same two spellings inside one spec already collapse to one keycap through usKeycapOf.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cross-spec deduplication uses character identity instead of keycap identity
- confidence: likely

## Shortcut display drops distinct letter keys when Alt is optional
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:62 (keySpecKeycaps)
- scenario: A German-layout binding names key: ['ö', 'ä'] with mods: { alt: 'optional' } to accept either letter, with or without Alt. Both keys actuate the binding. The shortcut list and open keymap hint show only Ö because the display treats every non-ASCII spelling after the first as a modified form of the first key, even when both spellings are ordinary unmodified letters.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alternate-layout heuristic treats every later non-ASCII key as an alias
- confidence: sure

## Adjusting an operation from a root-only dispatcher can run a child's replacement action
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:132 (lastOperationHost)
- scenario: A dispatcher with hears: 'own' runs the root's immediate action whose params form adjusts stroke width. The active child has registered the same id for a different operation, and the root-only dispatcher edits the child's history, as in lastOperation.scope.test.ts. On a form change the keeper undoes the original entry and reruns through the host's active-leaf resolve, so the child's replacement runs in place of the action whose form was shown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: design
- cause: last-operation host uses the active leaf for both dependency and descriptor lookup
- confidence: sure

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
packages/routing/src/interactions/actions/actionForm.typetest.ts
packages/routing/src/interactions/actions/actionIcon.typetest.ts
packages/routing/src/interactions/actions/actionIds.ts
packages/routing/src/interactions/actions/actionItems.ts
packages/routing/src/interactions/actions/actionScope.ts
packages/routing/src/interactions/actions/actionSettings.ts
packages/routing/src/interactions/actions/actionShortcuts.ts
packages/routing/src/interactions/actions/actionTags.ts
packages/routing/src/interactions/actions/activeToolContext.tsx
packages/routing/src/interactions/actions/betweenGestures.ts
packages/routing/src/interactions/actions/binding.ts
packages/routing/src/interactions/actions/bindingOpts.ts
packages/routing/src/interactions/actions/bindingOverrides.ts
packages/routing/src/interactions/actions/buildDeps.ts
packages/routing/src/interactions/actions/defineAction.ts
packages/routing/src/interactions/actions/depNode.ts
packages/routing/src/interactions/actions/depRegistry.tsx
packages/routing/src/interactions/actions/handleWith.ts
packages/routing/src/interactions/actions/holdPreview.ts
packages/routing/src/interactions/actions/inputScope.tsx

<!-- done: 4 findings, files read: 23 -->
