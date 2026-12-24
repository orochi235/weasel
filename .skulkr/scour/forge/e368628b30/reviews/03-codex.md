## The build output policy reads a different Vite configuration from the build
- where: packages/forge/src/cli/cli.ts:21 (run)
- scenario: A Vite config uses `isPreview === false` to select its build root. The manual load omits that flag and Vite's actual build supplies it, so the policy can approve a directory that the actual build uses as its root. The policy should use the root and settings of the build it controls.
- evidence: read
- severity: medium
- size: function
- cause: separate config loads with different environments
- confidence: likely

## A union control can collapse distinct variants into one choice
- where: packages/forge/src/csf/argsToSchema.ts:143 (variantsOf)
- scenario: An inferred union has members with `family: 'shape'` followed by `kind: 'circle'` or `kind: 'rect'`. The editor picks family and merges the members under shape, losing the ability to select circle or rect. The discriminant should distinguish the variants.
- evidence: read
- severity: medium
- size: function
- cause: singleton field selected without checking its distinct values
- confidence: sure

## Global conditions leave controls visible regardless of the toolbar
- where: packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)
- scenario: A typed CSF control declares `if: { global: 'mode', eq: 'dark' }`. Switching the toolbar to light leaves the control visible because the predicate is discarded. The exposed condition should follow the effective story global.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/csf/argsToSchema.ts
- size: design
- cause: no global reader for supported conditions
- confidence: sure

## Map and Set expandos are accepted even though the port drops them
- where: packages/forge/src/csf/portSafe.ts:73 (isPortSafe)
- scenario: A story updates an arg with `Object.assign(new Map([['alice', 1]]), { label: 'Scores' })`. The shim sends it as port-safe and the returned Map lacks label. A Set with the same metadata has the same problem. These values should stay local.
- evidence: read
- severity: medium
- size: line
- cause: collection expandos checked like plain object keys
- confidence: sure

## Reset-all misses previously cleared uncontrolled args
- where: packages/forge/src/csf/shims/preview-api.ts:38 (resetArgs)
- scenario: A story calls `updateArgs({ extra: 'new' })` for an undeclared arg, then clears it with `updateArgs({ extra: undefined })`. After the clear renders, reset-all misses extra because it appears in neither rendered args nor schema defaults. Clearing the local overlay then reveals the old config value 'new' instead of restoring the absent original arg.
- evidence: read
- severity: medium
- size: line
- cause: reset keys omit config-only args
- confidence: sure

## Conditions see a partial object while the story renders the restored object
- where: packages/forge/src/csf/argsToSchema.ts:355 (argsToSchema)
- scenario: An arg defaults to `{ label: 'Save', onClick: save }` and a second control tests it with an eq condition using that same object. The default config contains only label. The story restores onClick before rendering but the condition compares the projection and hides the control.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: condition reader skips restoration of unsent fields
- confidence: sure

## Stateful color matchers classify identical names differently
- where: packages/forge/src/csf/argsToSchema.ts:337 (matched)
- scenario: Two stories use the same project color matcher `/color$/gi` and each has a string arg named color. The first test advances the shared regex's lastIndex, so the second story gets a text control. Both arg names should match.
- evidence: read
- severity: low
- size: line
- cause: shared RegExp state
- confidence: sure

## Literal dotted CSF args are written as nested config
- where: packages/forge/src/csf/shims/preview-api.ts:35 (useArgs)
- scenario: A CSF story adds a display-only arg with `updateArgs({ 'button.label': 'Go' })`. The setter creates a nested button object, and the story reading `args['button.label']` gets undefined. The patch should update the named arg.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: literal arg name passed to dotted config setter
- confidence: sure

## Removing a dated item can attach the removed item's callback to its neighbor
- where: packages/forge/src/csf/portSafe.ts:155 (listWithUnsent)
- scenario: Two rows contain different Date values and separate onClick callbacks. Delete the first row in the config editor. The port-cloned Date on the surviving row fails sameKnob against both originals, so index fallback supplies the first row's callback. The surviving row should keep its own callback.
- evidence: read
- severity: medium
- size: function
- cause: identity comparison for cloned built-ins before index fallback
- confidence: sure

## Rebuilt schemas can overflow while describing a cyclic nested default
- where: packages/forge/src/protocol/schema.ts:113 (dataOf)
- scenario: A story builds a list using a custom item leaf whose default is a self-referential data object. The outer default can cross the port, but the nested item description recursively follows the cycle without a visited set. Describing the schema should terminate and preserve the cloneable default.
- evidence: read
- severity: medium
- size: function
- cause: unguarded recursive annotation traversal
- confidence: sure

## A shared URL can lose a JSON knob set to a string
- where: packages/forge/src/route/url.ts:326 (knobsToParams)
- scenario: Change `f.custom('json', true as unknown)` to the string `'hello'` and open the generated URL. The writer emits hello without JSON quotes and the JSON reader discards it. A string such as `'true'` instead reads back as a boolean.
- evidence: read
- severity: medium
- size: line
- cause: value-based writer paired with schema-based JSON reader
- confidence: sure

## JSON knobs can reject their own links after a valid change of value shape
- where: packages/forge/src/route/url.ts:173 (fits)
- scenario: A story uses `f.custom('json', { label: 'Auto' } as unknown)` and the caller sets it to null to clear the setting. The generated link contains valid JSON null, but the reader rejects it because the default is an object. The JSON leaf should restore the valid value.
- evidence: read
- severity: medium
- size: line
- cause: JSON validation infers a type from the default
- confidence: sure

## Stories that use their timeline throw when run through the test helper
- where: packages/forge/src/test/runStory.tsx:137 (runStory)
- scenario: Pass the timeline story in packages/forge/src/timeline/Playhead.stories.tsx to runStory. StoryTrial asks labkit for its trial clock, but the test mount supplies only StoryGlobalsContext, so usePlayhead throws despite the declared timeline. The test should supply a trial clock as the workshop does.
- evidence: read
- severity: medium
- size: design
- cause: test mount lacks trial clock context
- confidence: sure

## A render fault during the asynchronous check can pass the story test
- where: packages/forge/src/test/runStory.tsx:168 (runStory)
- scenario: A check clicks a story button that triggers a render throw and then awaits the next event turn. The boundary reports the fault, but runStory has already made its last checkRender call and returns successfully. The reported render fault should fail the run.
- evidence: read
- severity: medium
- size: line
- cause: render fault unchecked after check callback
- confidence: sure

## Suspending before the first commit leaves a stopped run pending
- where: packages/forge/src/test/runStory.tsx:152 (runStory)
- scenario: A story suspends on a pending React data request and another run starts after the test times out. Cleanup unmounts the first root, so the first run can never receive onRendered, yet its rendered promise stays pending. Stopping the run should release the render wait.
- evidence: read
- severity: medium
- size: function
- cause: teardown does not settle the initial render wait
- confidence: sure

## A bounded range control disappears when the component supplies its default
- where: packages/forge/src/csf/argsToSchema.ts:261 (controlled)
- scenario: A component defaults its opacity prop to 1 and the story declares an opacity range with min 0 and max 1, leaving args empty. A number control with the same declaration is exposed, but the range control is omitted, so the user cannot adjust opacity. The declared range should be editable while allowing the component default initially.
- evidence: read
- severity: medium
- size: function
- cause: range creation requires an explicit arg value
- confidence: sure

## Config answer keys collapse shared and distinct object references
- where: packages/forge/src/protocol/messages.ts:137 (configKey)
- scenario: A config holds `selected` and a list of selectable objects. A validator tests `items.includes(selected)`. Setting selected to a separately created object with the same fields changes validation, but the two configs have one key because stringify expands acyclic references by value. Structured clone preserves the reference relationship, so answer lookup should distinguish the two configs.
- evidence: read
- severity: low
- size: function
- cause: reference topology discarded in cache keys
- confidence: sure

## Files read

packages/forge/src/actionParamSchema.ts
packages/forge/src/cli/cli.ts
packages/forge/src/cli/parse.ts
packages/forge/src/cli/policy.ts
packages/forge/src/config.ts
packages/forge/src/csf/argsContext.ts
packages/forge/src/csf/argsToSchema.ts
packages/forge/src/csf/loadCsfModule.tsx
packages/forge/src/csf/portSafe.ts
packages/forge/src/csf/propArgTypes.ts
packages/forge/src/csf/shims/preview-api.ts
packages/forge/src/csf/types.ts
packages/forge/src/icons.gen.ts
packages/forge/src/index.ts
packages/forge/src/kitIcons.tsx
packages/forge/src/messageOf.ts
packages/forge/src/pbt.fixture.ts
packages/forge/src/play.ts
packages/forge/src/protocol/channel.ts
packages/forge/src/protocol/messages.ts
packages/forge/src/protocol/schema.ts
packages/forge/src/route/url.ts
packages/forge/src/test/index.ts
packages/forge/src/test/play.ts
packages/forge/src/test/runStory.tsx
packages/forge/src/testing/frame.ts
packages/forge/src/testing/loupe.ts
packages/forge/src/testing/shell.ts
packages/forge/src/testing/stalledCommand.ts
packages/forge/src/title.ts

<!-- done: 17 findings, files read: 30 -->
