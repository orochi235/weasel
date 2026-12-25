## The default resolution story promises an ambient candidate that cannot match
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:14 (Default)
- scenario: Open Default with its initial primary drag on a selected body. Move matches, but the fixture's ambient pan requires middle and never appears below it. Switching to middle removes the primary move, so the story never demonstrates the advertised ordering.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/toolkit.fixtures.ts
- size: line
- cause: fixture button differs from story input
- confidence: sure

## Action binding chips discard alternate keys
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: Inspect an action whose key binding names Delete and Backspace, as the toolkit pen fixture does for its tool binding. The action table's chip path takes only the first keycap and leaves Backspace undiscoverable.
- evidence: read
- severity: medium
- size: function
- cause: singular shortcut projection
- confidence: sure

## Action binding chips discard explicit forbidden modifiers
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: Inspect a key action with key k and mods shift:false. The early chip return skips the explicit “without Shift” rendering even though a shifted press is rejected.
- evidence: read
- severity: low
- size: line
- cause: shortcut fast path bypasses modifier constraints
- confidence: sure

## Action binding chips make a held key look like a press
- where: packages/devtools/src/toolkit/ActionTable.tsx:84 (renderSpec)
- scenario: Compare a Space keyHeld action with a Space key action in the catalog. Both display the same Space chip, hiding that one stays engaged until release.
- evidence: read
- severity: low
- size: line
- cause: shortcut projection drops gesture kind
- confidence: sure

## Tool table shows only one of several switch keys
- where: packages/devtools/src/toolkit/ToolTable.tsx:30 (ToolTable)
- scenario: Assign two switch shortcuts to a tool in the keymap. Both appear in its ToolShortcuts array, but the Switch cell displays only the first, leaving the second invisible.
- evidence: read
- severity: medium
- size: function
- cause: shortcut array truncated
- confidence: sure

## Action table can give the wrong reason for a blocked action
- where: packages/devtools/src/toolkit/ActionTable.tsx:31 (ActionTable)
- scenario: Render the table outside the active canvas's dep provider within a shared ActionsProvider. An action rejected by the active canvas eligibility rule is disabled by useActionStates, but the table asks eligibility of its local registry and can label it disabled instead of ineligible.
- evidence: read
- severity: low
- size: function
- cause: eligibility evaluated in a different scope
- confidence: sure

## Live resolution keeps old verdicts when the canvas context changes
- where: packages/devtools/src/toolkit/ResolutionView.tsx:102 (ResolutionView)
- scenario: In Toolkit Builder, choose an input for a selection-dependent action such as Undo, then edit the canvas so undo becomes available. The resolver callback retains its identity and the picker input, tools and registered actions can all remain the same. The table keeps the disabled verdict until an effect dependency changes.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/ToolkitBuilder.tsx, packages/core/src/canvas/SceneCanvas/useCanvasDispatcher.ts
- size: design
- cause: resolver context changes have no subscription or revision
- confidence: sure

## Route reflection selects the opposite slot winner from dispatch
- where: packages/devtools/src/toolkit/useToolReflection.ts:61 (slottedTools)
- scenario: Mount a custom registry tool with the same id as an ambient entry and give them different bindings. The Route and Conflict tables reflect the registry binding and omit the ambient binding that routedEntries actually keeps. The same inversion occurs between a registry tool and a preset contribution sharing an id.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/RouteTable.tsx, packages/devtools/src/toolkit/ToolTable.tsx
- size: function
- cause: independent slot precedence
- confidence: sure

## Standalone resolution chooses the wrong winner between same-id ambient and preset entries
- where: packages/devtools/src/toolkit/ResolutionView.tsx:113 (ResolutionView)
- scenario: Pass useToolReflection's bindingTools to standalone ResolutionView with an ambient entry and a preset contribution sharing an id. The later preset overwrites the ambient entry in the view's Map, whereas canvas routing gives ambient priority.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/useToolReflection.ts
- size: design
- cause: picker input order doubles as dispatch precedence
- confidence: sure

## Reflection loses earlier held tools while several tools are engaged
- where: packages/devtools/src/toolkit/useToolReflection.ts:182 (useToolReflection)
- scenario: Hold tool B, then tool A, a stack supported by useTools. Give A no binding for the inspected gesture and B a matching held binding. Standalone ResolutionView fed the reflection's stack omits B, even though the dispatcher can fall through to it.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: design
- cause: top held id substituted for full stack
- confidence: sure

## Resolution cannot inspect hover or held-key bindings
- where: packages/devtools/src/toolkit/resolutionInput.ts:24 (RESOLUTION_GESTURES)
- scenario: Inspect Shape Builder's hover preview or Pathfinder's held-key tools. Neither gesture is selectable, so no input can show their candidates or verdicts.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: gesture picker omits dispatched gesture kinds
- confidence: sure

## Selecting Space or Esc can synthesize the wrong key
- where: packages/devtools/src/toolkit/resolutionInput.ts:100 (synthesizeInput)
- scenario: Declare a key spec using the supported name Space, then pick Space in Resolution. The synthetic event carries the literal string Space, while matchKey normalizes the binding to a space character. An actual Space press matches and the picker reports no candidate. Esc has the same issue with Escape.
- evidence: read
- severity: medium
- size: line
- cause: binding aliases passed as event keys
- confidence: sure

## Resolution ignores physical-key alternatives
- where: packages/devtools/src/toolkit/resolutionInput.ts:150 (keyNamesOf)
- scenario: Inspect reorder's Cmd+Option+BracketRight on a keyboard layout that produces a character outside the binding's key list. The live matcher can select reorder by BracketRight. The picker exposes only the authored characters and synthesizes no code, so it cannot show how that physical press competes with other bindings.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: keyboard input represented by key text alone
- confidence: sure

## A selection-agnostic kind binding cannot be compared on a selected node of that kind
- where: packages/devtools/src/toolkit/resolutionInput.ts:168 (targetOptionsFor)
- scenario: Define a click on kind:text and a general click on selected-body. For a selected text node both bindings compete, but the picker offers either a text node forced unselected or a selected body with no kind. Neither input shows both candidates.
- evidence: read
- severity: medium
- size: function
- cause: selected-kind option depends on an explicitly selected kind spec
- confidence: sure

## Resolution's button contract admits ignored pointerDown choices
- where: packages/devtools/src/toolkit/resolutionInput.ts:62 (ResolutionInput)
- scenario: Build a ResolutionInput with pointerDown and the secondary button, which the field docs explicitly allow. Synthesis drops the button and the matcher sees a primary press, although secondary has no eager dispatch. The drag picker correctly keeps the button.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: shared button field admits an unsupported gesture combination
- confidence: sure

## Conflict rows hide the channels that make the bindings conflict
- where: packages/devtools/src/toolkit/ConflictTable.tsx:29 (ConflictTable)
- scenario: Inspect two ties on the same gesture, one gated on pen engaged and the other on another channel engaged. The route cell renders both using the collapsed engaged phase, hiding which channel condition applies. Conflict supplies phaseAtoms and the routing formatter retains them.
- evidence: read
- severity: low
- size: line
- cause: collapsed phase used as the route label
- confidence: sure

## Route rows omit the action they dispatch
- where: packages/devtools/src/toolkit/RouteTable.tsx:71 (ROUTE_COLUMNS)
- scenario: Inspect the fixture's select tool routes for moving, marquee and rotating. Registry entries identify the destination action for each route, and the table uses it in the row id, but no column displays it. Routes of one owner with identical displayed fields and different actions are indistinguishable.
- evidence: read
- severity: low
- size: function
- cause: action id used only as row identity
- confidence: sure

## Action rows hide wheel direction and hover motion
- where: packages/devtools/src/toolkit/ActionTable.tsx:95 (renderSpec)
- scenario: Inspect viewport zoom actions bound to wheel up and wheel down or display the move and leave bindings of a hover tool as action bindings. Their direction or motion filters affect matching, but the labels show the same gesture name for both.
- evidence: read
- severity: low
- size: function
- cause: gesture-specific filters omitted from label
- confidence: sure

## Files read

packages/devtools/src/toolkit/ActionTable.module.css
packages/devtools/src/toolkit/ActionTable.stories.tsx
packages/devtools/src/toolkit/ActionTable.tsx
packages/devtools/src/toolkit/ConflictTable.stories.tsx
packages/devtools/src/toolkit/ConflictTable.tsx
packages/devtools/src/toolkit/ResolutionControls.tsx
packages/devtools/src/toolkit/ResolutionView.module.css
packages/devtools/src/toolkit/ResolutionView.stories.tsx
packages/devtools/src/toolkit/ResolutionView.tsx
packages/devtools/src/toolkit/RouteTable.stories.tsx
packages/devtools/src/toolkit/RouteTable.tsx
packages/devtools/src/toolkit/ToolTable.stories.tsx
packages/devtools/src/toolkit/ToolTable.tsx
packages/devtools/src/toolkit/gridCells.tsx
packages/devtools/src/toolkit/resolutionInput.ts
packages/devtools/src/toolkit/tables.module.css
packages/devtools/src/toolkit/toolkit.fixtures.ts
packages/devtools/src/toolkit/useToolReflection.ts

<!-- done: 18 findings, files read: 18 -->
