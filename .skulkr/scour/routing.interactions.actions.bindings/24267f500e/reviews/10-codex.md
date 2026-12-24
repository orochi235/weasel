## Replacing an action during its hold runs the replacement with the previous action's deps
- where: packages/routing/src/interactions/actions/holdPreview.ts:80 (holding)
- scenario: Press a held shortcut for a registered immediate action, then replace that action under the same id before releasing the key. If the replacement declares a dep the original did not, release resolves the replacement but gives its gate and invoker the original press's bag. A declared read throws in development and gets undefined in production. Release should build the replacement's deps in the scope that started the hold.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: live descriptor paired with captured deps
- confidence: sure

## A second UI invocation starts with deps captured before the first invocation commits
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:283 (registry.begin)
- scenario: Begin a settings scrub whose dep source returns the current immutable selection snapshot, then begin the same action again. The dispatcher commits the prior handle, whose commit can update selection. The admission callback evaluates the new snapshot, but the newly admitted invoker starts with the old snapshot. The gate and start should receive the same post-commit deps.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts, packages/routing/src/interactions/dispatcher/dispatcherApi.ts
- size: function
- cause: deps built before committing the prior handle
- confidence: sure

## A held preview drops the routed view from the target's params
- where: packages/routing/src/interactions/actions/holdPreview.ts:64 (holding)
- scenario: Use a held shortcut in a named secondary view with a target whose preview chooses where to draw from params.viewId. The press gives the separate view argument to the preview gate but leaves viewId out of the params passed to the preview itself. Release adds viewId before invoking the target, so the preview draws in the default view while the operation runs in the secondary view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: routed view merged only at release
- confidence: sure

## Shortcut chips omit distinct non-ASCII key alternatives
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:47 (keySpecShortcuts)
- scenario: Bind a command to either Enter or é on a French keyboard using a key spec with key ['Enter', 'é']. The matcher accepts both, but the shortcut list displays only Enter because every non-ASCII character after the first emitted shortcut is treated as another spelling of the same keycap. Enter and é are separate keys, so both should be displayed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: non-ASCII character assumed to be a keycap alias
- confidence: sure

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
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

<!-- done: 4 findings, files read: 22 -->
