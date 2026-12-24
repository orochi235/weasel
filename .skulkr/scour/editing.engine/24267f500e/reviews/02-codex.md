## SVG text is discarded when an unsupported file accompanies it
- where: packages/editing/src/ingest/svgHandler.ts:108 (kitSvgHandler.handle)
- scenario: A drag carries valid SVG markup as text/plain and a PDF with no registered PDF handler. Ingest routes the SVG string to kit:svg, but the presence of the unmatched PDF suppresses conversion of that string and nothing lands. The SVG should land, as the ghost for this combination indicates.
- evidence: read
- severity: medium
- fix: packages/editing/src/ingest/ghost.ts
- size: function
- cause: file presence is treated as successful handling of another representation
- confidence: sure

## A malformed first clipboard flavor masks a usable copy in another flavor
- where: packages/editing/src/ingest/weaselJsonHandler.ts:65 (kitWeaselJsonHandler.handle)
- scenario: A clipboard event offers an empty custom Weasel MIME string first and a valid Weasel copy as text/plain second. Both are claimed by kit:weasel-json. It tries the empty custom flavor, returns on parse failure, and loses the usable copy. It should use the first usable representation of the copy.
- evidence: read
- severity: medium
- fix: packages/editing/src/ingest/weaselJsonHandler.ts
- size: function
- cause: first match wins before validation
- confidence: sure

## A newly attached scene is seeded from the hook's original props
- where: packages/editing/src/selection/useSelection.ts:130 (useSelection)
- scenario: Mount the hook with scene A and initial ['a'], then reuse the component for empty scene B with initial ['b']. The effect writes 'a' into scene B, or leaves B empty if B rejects unknown ids. The initial value supplied for scene B should seed it with 'b'.
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts
- size: line
- cause: initial options are captured for the component lifetime instead of the store attachment
- confidence: sure

## An intervening selection change can leave a stale range anchor after undo
- where: packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)
- scenario: In order A–E click B, then Shift-click D to select B–D with anchor B. A command changes the selection, then undo restores B–D. Shift-click E extends from B because the restored ids compare equal by value. The documented fallback after an external write such as undo should range from D, the last restored id.
- evidence: read
- severity: medium
- fix: packages/editing/src/selection/useSelection.ts
- size: function
- cause: equal selection contents are mistaken for uninterrupted selection history
- confidence: sure

## The kit binding sweep omits the opacity scrub tool
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools)
- scenario: Run the kit binding ID, phase, or collision checks. The exported useOpacityScrubTool hook used by WeaselDraw builds two wheel bindings and an action, but the module walk only visits values and builtinTools never calls that hook. Changes to those bindings escape the kit-wide checks.
- evidence: read
- severity: low
- fix: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
- size: function
- cause: incomplete hook-built tool inventory
- confidence: sure

## Files read
packages/editing/src/deps/presetDeps.tsx
packages/editing/src/deps/resizePolicy.ts
packages/editing/src/deps/sceneLeaves.ts
packages/editing/src/engine.ts
packages/editing/src/engineStandardActions.ts
packages/editing/src/groups.ts
packages/editing/src/icons.gen.ts
packages/editing/src/icons.table.ts
packages/editing/src/index.ts
packages/editing/src/ingest/ghost.ts
packages/editing/src/ingest/imageHandler.ts
packages/editing/src/ingest/kitHandlers.ts
packages/editing/src/ingest/svgHandler.ts
packages/editing/src/ingest/weaselJsonHandler.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.allow.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
packages/editing/src/integration/interactions/actions/pbt.fixture.ts
packages/editing/src/namedPresets.ts
packages/editing/src/presets.ts
packages/editing/src/selection/useSelection.ts
packages/editing/src/test-seams.ts
packages/editing/src/useStandardActions.ts
<!-- done: 5 findings, files read: 22 -->
