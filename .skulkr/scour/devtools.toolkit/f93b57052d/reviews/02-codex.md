## Action Table drops alternative keyboard shortcuts
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: Register an action with a key binding for both Delete and Backspace. The chip shows Delete alone, although either key fires the action. The shortcut projection already produces both chips.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: singular shortcut projection
- confidence: sure

## Action Table displays held and one-shot key bindings identically
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: Compare an action with a keyHeld binding for Space and one with a key binding for Space. Both display the same chip, although the former is engaged while the key is held and the latter handles a keystroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shortcut projection drops gesture kind
- confidence: sure

## Action Table omits the direction of wheel bindings
- where: packages/devtools/src/toolkit/ActionTable.tsx:95 (renderSpec)
- scenario: Give zoom-in and zoom-out actions opposite wheel directions. Both appear as wheel with identical modifiers, so the binding column fails to distinguish the inputs that invoke them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wheel direction omitted from fallback label
- confidence: sure

## Default resolution story has no ambient pan candidate
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:14 (Default)
- scenario: Open the default story, which promises an ambient pan below the move. The picker starts at primary drag and the fixture binds pan exclusively to middle drag, so the pan row never appears in the advertised initial case.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/toolkit.fixtures.ts
- size: line
- cause: fixture button disagrees with story input
- confidence: sure

## Live resolution keeps stale verdicts after canvas-only state changes
- where: packages/devtools/src/toolkit/ResolutionView.tsx:99 (ResolutionView)
- scenario: In ToolkitBuilder, resolve a selection-dependent action and then change selection on the canvas without changing tool or binding declarations. The canvas resolver reads the current deps when called, but the view caches its previous answer until a picker or listed effect dependency changes.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/ToolkitBuilder.tsx
- size: design
- cause: live query has no invalidation for dispatch context changes
- confidence: sure

## Route and conflict reflection use the losing entry for shared ids
- where: packages/devtools/src/toolkit/useToolReflection.ts:164 (useToolReflection)
- scenario: Mount a registry tool and an ambient entry with the same id and different drag bindings. The live canvas uses the ambient entry through routedEntries. The reflection builds routes and conflicts from the registry entry instead, omitting the binding that actually routes and treating its replacement as an active-slot tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: display slot deduplication reused for dispatcher reflection
- confidence: sure

## Standalone resolution gives a shared id to the wrong slot
- where: packages/devtools/src/toolkit/ResolutionView.tsx:113 (ResolutionView)
- scenario: Pass reflection.bindingTools for a canvas with an ambient tool and preset contribution sharing an id. The reflection lists the contribution after the ambient tool, so the Map keeps the contribution. The live canvas registers ambient last and resolves the ambient binding.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/useToolReflection.ts
- size: design
- cause: flat entry list loses slot precedence
- confidence: sure

## Resolution never simulates physical key codes
- where: packages/devtools/src/toolkit/resolutionInput.ts:95 (synthesizeInput)
- scenario: Inspect Draw's Shift+Digit3 grid shortcut alongside a logical Shift+3 binding. A real US Shift+Digit3 event reports key '#' and code 'Digit3', so it matches the grid binding by code. The picker can synthesize only key '3', which would also match the logical binding, and cannot show the real event's candidates.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: input model represents only logical key strings
- confidence: sure

## Resolution cannot inspect held-key bindings
- where: packages/devtools/src/toolkit/resolutionInput.ts:26 (RESOLUTION_GESTURES)
- scenario: Inspect a tool switch declared with a held Space hotkey. The key picker excludes keyHeld specs, and even if another binding offers Space, the synthesized key event cannot match the held binding, which requires keyHeld with phase down.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: function
- cause: held-key events omitted from picker and synthesis
- confidence: sure

## Action Table can mislabel ineligibility as a disabled predicate
- where: packages/devtools/src/toolkit/ActionTable.tsx:31 (ActionTable)
- scenario: Render the table beside a canvas under their shared actions provider, with an active canvas scope whose rule rejects an action and no dep provider around the table. useActionStates returns disabled from the active scope's eligibility check. The separate nearest-dep check treats eligibility as true and the cell says disabled instead of ineligible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionBar/useActionStates.ts
- size: function
- cause: verdict and fallback reason query different scopes
- confidence: sure

## Held-hotkey story starts with no held-tool match
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:19 (HotkeyHeld)
- scenario: Open HotkeyHeld. On the initial selected-body drag, the pen's anchor predicate rejects the hit, so select's move still wins. The initial state fails to demonstrate the advertised hotkey precedence.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/toolkit.fixtures.ts
- size: line
- cause: held tool has no binding for the story's starting input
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

<!-- done: 11 findings, files read: 18 -->
