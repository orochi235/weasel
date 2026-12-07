## Localized variant titles mistake parts of words for whole words
- where: packages/routing/src/interactions/actions/actionItems.ts:68 (actionItemTitle)
- scenario: An action labeled "का" with a variant labeled "की" produces the title "की" instead of "का: की". The vowel signs are combining marks and the tokenizer strips both, leaving the same consonant for each label.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: word matching drops combining marks
- confidence: sure

## Shortcuts disappear for variants with separately declared nested params
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:99 (paramsMatch)
- scenario: A variant and a binding each declare `{ stroke: { width: 2 } }` as separate literals. The binding runs the variant's operation, but the palette omits the shortcut because the two stroke objects have different identities.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference equality for structured params
- confidence: sure

## Warning deduplication retains expired action IDs indefinitely
- where: packages/routing/src/interactions/actions/actionEnabled.ts:19 (warnThrew, checkEnabled)
- scenario: In a development session with generated action IDs, repeatedly register an action whose enabled predicate throws or runs slowly and release it as its document or plugin view closes. The module retains every affected ID for the entire process and grows with each such registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level warning sets
- confidence: sure

## Variant entry keys can collide across distinct actions
- where: packages/routing/src/interactions/actions/actionItems.ts:41 (actionItems)
- scenario: An action `export` has variant key `pdf` and a separate action is named `export:pdf`. Registration accepts both IDs, but their entries share `export:pdf`, so a list keyed by entry key cannot distinguish them.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ambiguous delimiter in entry key
- confidence: sure

## Binding documentation puts params where the dispatcher cannot read them
- where: packages/routing/src/interactions/actions/binding.ts:54 (BoundGesture)
- scenario: An author follows the object-form example and supplies `{ spec, params: { axis: 'x' } }` in defaultBinding. The typed form rejects it and a JavaScript caller gets no axis because actionBindings only reads `opts.params`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: example omits opts nesting
- confidence: sure

## Editing the exposed hotkey stack desynchronizes holds from their releases
- where: packages/routing/src/interactions/actions/activeToolContext.tsx:94 (ToolNode.snapshot)
- scenario: Push hand and eyedropper, reverse the publicly typed mutable hotkeyStack, then call the hand release. The release removes eyedropper because the token array is still in the old order. Reversing also changes the snapshot in place without notifying subscribers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable internal array exposed beside a private parallel array
- confidence: sure

## Releasing a hold can refuse the view that accepted its press
- where: packages/routing/src/interactions/actions/holdPreview.ts:71 (holding)
- scenario: Bind a hold to a named minimap view and give its target an eligibility rule requiring that view. Dispatch evaluates the press against a rule context with the routed view ID and shows the preview. Release evaluates the raw ruleCtx dep again without the press view ID and can drop the commit while the view and rule are unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: routed view omitted from release rule context
- confidence: sure

## Imperative action gates discard the supplied view ID
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:300 (ActionsNode.registry.trigger, preview, begin)
- scenario: Call an action whose enabled predicate requires viewId "detail" with params carrying `world` and `viewId: 'detail'`. Trigger passes the world point but the predicate's view argument is undefined, so an action that the dispatcher accepts in that view is refused through the registry. Preview and begin make the same omission.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invocation gate extracts world but drops viewId
- confidence: sure

## A ranked wrapper loses prototype methods on a custom dep registry
- where: packages/routing/src/interactions/actions/depNode.ts:113 (rankedDepRegistry)
- scenario: Pass a custom DepRegistry implemented as a class with register and get methods on its prototype. The ranked wrapper overrides register but spreading the instance copies no get method. Calling get on the returned DepRegistry throws instead of resolving a dep as the original registry does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object spread assumes own enumerable methods
- confidence: sure

## The enabled predicate documentation contradicts point-aware trigger calls
- where: packages/routing/src/interactions/actions/action.ts:147 (ActionDispatch.enabled)
- scenario: A caller uses `trigger` with params carrying a world point, as a context menu can. The opening contract says trigger passes no point, so an author following it can handle position only inside run. The actual registry passes the point into enabled first, and the later at documentation correctly describes that behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale trigger contract
- confidence: sure

## Files read

packages/routing/src/interactions/actions/ActionsProvider.tsx
packages/routing/src/interactions/actions/action.ts
packages/routing/src/interactions/actions/actionEnabled.ts
packages/routing/src/interactions/actions/actionIcon.typetest.ts
packages/routing/src/interactions/actions/actionIds.ts
packages/routing/src/interactions/actions/actionItems.ts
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

<!-- done: 10 findings, files read: 21 -->
