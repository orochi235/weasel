## A dep subscriber can invoke an action on the previous canvas during activation
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:227 (ActionsNode.activate)
- scenario: Two canvases share root registries. Canvas A is active and a root dep subscriber reacts to selection changing across canvases by triggering an action through the root actions registry. Activating B synchronously notifies the dep subscriber before the actions tree switches, so the subscriber reads B's deps but trigger resolves and invokes on A. Scope activation should publish the new canvas consistently to subscribers.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeNode.ts, packages/routing/src/interactions/actions/inputScope.tsx
- size: design
- cause: scope trees publish activation separately
- confidence: sure

## A held action can read the previous descriptor's dependencies on release
- where: packages/routing/src/interactions/actions/holdPreview.ts:79 (holding)
- scenario: Hold a preview key for an action that has no eligibility rule, then register a replacement for that id with an eligibility rule before releasing. The hold resolves the replacement as promised, but reads ruleCtx from the press bag, where the original hold never declared it. This throws in dev and leaves the release gate without the current rule context in production. The same mismatch applies when the replacement adds a dependency its invoker reads.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: live descriptor resolution paired with press-time dependency resolution
- confidence: sure

## A held shortcut drops the routed view when it rechecks eligibility
- where: packages/routing/src/interactions/actions/holdPreview.ts:79 (holding)
- scenario: In a canvas with a minimap view, hold a preview shortcut whose action has an eligible.when rule that accepts only the minimap by RuleCtx.viewId. The dispatcher adds that view id when admitting the press. The release asks the published getRuleCtx thunk directly through eligibleNow, so it can see an absent or different view id and cancel a release that is still eligible in the hold's view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the release gate uses the base rule context without the routed view
- confidence: sure

## Imperative actions ignore the requested view in their eligibility gate
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:181 (ActionsNode.eligibleNow)
- scenario: A menu triggers an action with { viewId: 'minimap' } and the action's eligible.when checks RuleCtx.viewId. The enabled predicate sees 'minimap', but the eligibility gate reads the base ruleCtx thunk without the requested view. Trigger, preview and begin can refuse an action admitted by the gesture dispatcher in that same view, or admit one excluded there.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/scopeOperationHost.ts
- size: function
- cause: invocation view is forwarded only to enabled
- confidence: sure

## A held preview can receive a different view from the eventual run
- where: packages/routing/src/interactions/actions/holdPreview.ts:67 (holding)
- scenario: Bind an action with a view-specific preview to a held shortcut in the minimap, without including a viewId in binding params because the dispatcher supplies it. The preview receives only the binding params and draws using its default view, while the release passes the minimap viewId to the invoker. An imperative preview with the same params as the resulting run receives the viewId.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: view injection happens only on release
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

<!-- done: 5 findings, files read: 22 -->
