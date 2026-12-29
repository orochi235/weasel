## Retained updateArgs callbacks drop frame-local writes after a config change
- where: packages/forge/src/csf/shims/preview-api.ts:26 (useArgs)
- scenario: A component registers its initial updateArgs with a subscription while label is "old". The panel changes label to "new". When the subscription calls updateArgs({ label: undefined }), the overlay covers only "old" and the render keeps showing "new" instead of clearing it.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: function
- cause: overlay coverage reads captured config
- confidence: sure

## Retained resetArgs callbacks miss args added since registration
- where: packages/forge/src/csf/shims/preview-api.ts:49 (useArgs)
- scenario: A story registers its initial resetArgs with a reset shortcut, then adds a cloneable extra arg via updateArgs. After the config echoes it, the shortcut calls resetArgs() and leaves extra in config and in the rendered args. Even resetArgs(['extra']) from that callback skips the write at line 56.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: function
- cause: reset enumerates and tests captured config
- confidence: sure

## Escaping a reserved key can break sharing with a sibling object
- where: packages/forge/src/csf/unsentMark.ts:37 (escaped)
- scenario: Send an arg shaped as { details: { $unsent: 'notes', shared }, shared, onClick: () => {} }, with shared = { label: 'same object' }. The split projection copies details.shared while escaping details, then sends the unescaped sibling shared by its original reference. After cloning and restoring, details.shared !== shared even though both originally named one object.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/unsentMark.ts, packages/forge/src/csf/portSafe.ts
- size: design
- cause: whole-subtree escaping mixes copied and original references
- confidence: sure

## Story render types promise required args that the runtime can omit
- where: packages/forge/src/csf/types.ts:57 (CsfShared.render)
- scenario: A Meta<{ label: string }> with render: ({ label }) => label.toUpperCase() and a StoryObj<{ label: string }> of {} both typecheck without meta or story args. The loader calls render with an object lacking label and the story throws. A declared required arg can also disappear through useArgs's supported explicit clear.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/types.ts
- size: design
- cause: partial annotations feed a fully required render parameter
- confidence: sure

## The runtime loader ignores the explicit story order honored by the indexer
- where: packages/forge/src/csf/loadCsfModule.tsx:234 (loadCsfModule)
- scenario: A module exports Alpha and Beta with __namedExportsOrder = ['Beta', 'Alpha']. The Vite index lists Beta first, but a caller of forge's exported loadStories receives Alpha first because module namespace keys are enumerated in name order and the hint is only filtered out.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: runtime treats the ordering export only as reserved
- confidence: sure

## A pending object replacement restores the old config against the new object
- where: packages/forge/src/csf/shims/preview-api.ts:40 (useArgs)
- scenario: A button arg starts as { label: 'Open', onClick: open }. The story calls updateArgs({ button: { label: 'Close' } }) over the asynchronous port. The local base changes immediately, so the render before the echo sees { label: 'Open' } with its callback already gone. A render that still calls the callback for the Open state can throw before the new value arrives.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/csf/argsContext.ts
- size: design
- cause: restoration base switches before the config it describes
- confidence: sure

## Remounting a story resurrects callbacks removed by a cloneable replacement
- where: packages/forge/src/csf/loadCsfModule.tsx:269 (withArgs)
- scenario: A story starts with button = { label: 'Open', onClick: open } and writes button = { label: 'Disabled' } through updateArgs. The rendered button loses onClick as requested. Reopen the trial with that saved config and onClick is restored from the original args, even though the saved button came from a complete replacement.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/portSafe.ts
- size: design
- cause: the wire value loses the distinction between an edit and a replacement
- confidence: sure

## A play step can replace the original rejection with a formatting error
- where: packages/forge/src/csf/playSteps.ts:11 (failedIn)
- scenario: A play step rejects with a dictionary made with Object.create(null), such as a validation error map. String(thrown) itself throws, so the test reports a conversion TypeError without the step label or original cause instead of reporting the labeled step failure.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/playSteps.ts
- size: function
- cause: failure formatting assumes every throwable coerces to a string
- confidence: sure

## Files read

packages/forge/src/csf/loadCsfModule.tsx
packages/forge/src/csf/playSteps.ts
packages/forge/src/csf/portSafe.ts
packages/forge/src/csf/propArgTypes.ts
packages/forge/src/csf/reservedExports.ts
packages/forge/src/csf/shims/preview-api.ts
packages/forge/src/csf/types.ts
packages/forge/src/csf/unsentMark.ts

<!-- done: 8 findings, files read: 8 -->
