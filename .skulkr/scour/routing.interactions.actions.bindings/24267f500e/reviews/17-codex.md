## A throwing dep source escapes trigger and preview
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:299 (registry.trigger)
- scenario: A host registers a live dep that throws when its backing editor is unavailable during teardown. A toolbar calling trigger for an action that requires it gets an exception instead of false. The dep bag is built before the try, and preview also builds it outside the preview error boundary.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/showPreview.ts
- size: function
- cause: dependency resolution outside the invocation error boundary
- confidence: sure

## A method-style enabled predicate loses its receiver
- where: packages/routing/src/interactions/actions/actionEnabled.ts:88 (checkEnabledCarrying)
- scenario: An action declares enabled() { return this.label === 'Paste' ? true : 'Unavailable'; }. The predicate typechecks and the action descriptor supplies the label. Chrome calls checkEnabled, which calls the extracted function with an undefined receiver and reports PredicateThrew. A predicate called through its action object can read the label, as checkActive already lets an active method do.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/runGates.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: function
- cause: unbound method call
- confidence: sure

## Action scope subscribers miss a dep registry swap
- where: packages/routing/src/interactions/actions/ActionsProvider.tsx:203 (ActionsNode.subscribe)
- scenario: Mount ActionsProvider under a DepRegistryScope and subscribe through actionScopeOf. Switch DepRegistryScope to isolate in place. The stable ActionsNode starts reading the new dep registry through its ref, but the subscription stays attached to the old registry until an unrelated action-tree change. A selection update announced by the new registry can leave enabled state stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the provider updates the registry ref without notifying scope subscribers
- confidence: sure

## A UI hold loses the held action’s tuned invocation location
- where: packages/routing/src/interactions/actions/holdPreview.ts:72 (holding)
- scenario: Register a view-specific immediate action and its hold, then tune the immediate action with params { viewId: 'detail' }. With the published rule context in the root view, trigger on the immediate action passes its detail-view eligibility gate. Begin on the hold without explicit params fails the same gate because the hold creates a fresh invoker whose metadata does not expose the held action's tuning. A tuned world point is likewise missing from the enabled gate.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/runGates.ts, packages/routing/src/interactions/actions/tuning.ts
- size: function
- cause: the hold copies the target gates without carrying the target invocation’s location defaults
- confidence: sure

## A hold can preview and commit with different values from the same tuning
- where: packages/routing/src/interactions/actions/holdPreview.ts:77 (holding)
- scenario: Give a detail-view UI hold a tuning whose params thunk supplies a world point. Start it when the point is inside the target, then move the point outside before commit. The release rereads the binding params for run, but passes the captured start point to enabled, so a position-gated action can commit at a point it would reject. The hold tests already exercise a binding thunk changing params between press and release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release combines fresh params with the starting gate point
- confidence: sure

## Equivalent key aliases can produce duplicate shortcut chips
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:117 (distinctShortcuts)
- scenario: An action has a raw default key spec named Space and a second binding from key('Space'), which normalizes the name to the literal space character. The matcher treats both names as one key and keySpecKeycaps deduplicates them within a spec. Across specs this function uses foldKey without resolving aliases, so it returns two chips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: deduplication token skips keyboard alias normalization
- confidence: sure

## Shortcut chips mislabel physical numpad-only keys
- where: packages/routing/src/interactions/actions/actionShortcuts.ts:65 (keySpecKeycaps)
- scenario: A binding accepts F13 or physical NumpadEnter. It fires from the numpad Enter but leaves the main Enter alone. Its shortcut chips advertise F13 and Enter because usKeyNameOf drops the physical distinction.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: function
- cause: physical code displayed as an interchangeable logical key
- confidence: sure

## defineAction lets known ids override their schema parameter type
- where: packages/routing/src/interactions/actions/defineAction.ts:77 (defineAction)
- scenario: With a schema entry 'review.stamp': { size: number }, defineAction<'review.stamp', { size: string }> accepts a run that calls params?.size.trim(). The documented registry.trigger('review.stamp', { size: 12 }) also typechecks, but the invoker throws on that number. The second generic is documented for runtime ids outside the schema and is also accepted for known ids.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: explicit parameter type can bypass the known-id schema
- confidence: sure

## Palette titles repeat the action name in Japanese
- where: packages/routing/src/interactions/actions/actionItems.ts:83 (actionItemTitle)
- scenario: Localize Zoom as ズーム and Zoom In as ズームイン. The regular expression treats the entire variant label as one word, so the palette shows ズーム: ズームイン even though the name is already present at the start of the variant label. This is the Japanese equivalent of the Zoom In case that the title helper is meant to leave as written.
- evidence: read
- severity: low
- fix:
- size: function
- cause: word boundaries inferred only from runs of letters and marks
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

<!-- done: 9 findings, files read: 23 -->
