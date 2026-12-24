## An invalid contenteditable attribute creates a phantom tab stop
- where: packages/ui/src/createDomFocusScope.ts:23 (isEditingHost)
- scenario: A wrapper carries contenteditable="inherit" to inherit the surrounding noneditable state. The selector treats the wrapper as an editing host, so tabOrder lists it even though it is noneditable and has no native tab stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attribute selector treats invalid enumerated values as editable
- confidence: sure

## Focus subscriptions miss transitions from HTML controls to focusable SVG
- where: packages/ui/src/createDomFocusScope.ts:108 (subscribeFocus)
- scenario: Inside the scope, move focus from a button to an SVG element with tabindex="0". The focusout handler suppresses the notification because the destination is inside root, and focusin ignores the SVG. Subscribers retain the button while scope.focused reads null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focusout uses containment alone to classify the next target
- confidence: sure

## A named font spelled like a generic family is measured as the generic
- where: packages/ui/src/createDomMeasureEnv.ts:40 (cssFamilyList)
- scenario: A theme loads a font named "system-ui" and sets font-family to '"system-ui", sans-serif'. Measurement unquotes the first entry into the system-ui keyword, so text uses the platform font's metrics while the DOM uses the loaded face.
- evidence: read
- severity: low
- fix: packages/font/src/cssFamily.ts
- size: function
- cause: font family parsing discards quoted-name identity
- confidence: sure

## An unresolved font variable reuses another measurement's font
- where: packages/ui/src/createDomMeasureEnv.ts:28 (createDomMeasureEnv.text)
- scenario: Measure one label at 32px, then measure a 12px label with family 'var(--label-family, sans-serif)'. The helper preserves the variable in the canvas font assignment. Canvas has no element variable scope and rejects the shorthand, leaving the previous 32px font on the shared context.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalid canvas font assignment retains shared mutable font state
- confidence: sure

## The cursor proof sheet overflows narrow story panes
- where: packages/ui/src/cursors/cursors.stories.module.css:38 (grounds)
- scenario: Open AtProofSize with a 320px-wide pane. The sheet's column shrinks to the available width, but each centered grounds strip still needs 350px for three 96px images, padding and border. The strip extends outside its column and the outer samples can be clipped by the pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intrinsic strip width exceeds responsive grid track
- confidence: sure

## A closed shadow root makes drawn ancestry bypass the assigned slot
- where: packages/ui/src/drawnParentOf.ts:4 (drawnParentOf)
- scenario: A web component assigns a light-DOM button to a slot nested in a closed shadow root. Calling drawnParentOf(button) returns the host, since the public assignedSlot getter hides slots in closed roots. A layout or visibility walk misses the slot and its wrappers even though the button is drawn inside them.
- evidence: read
- severity: low
- fix: packages/ui/src/isRendered.ts
- size: design
- cause: closed shadow slots are inaccessible to the ancestry query
- confidence: sure

## Focus recovery in a shadow tree mistakes the host for surviving focus
- where: packages/ui/src/focusNear.ts:20 (focusIsNowhere)
- scenario: Mount Tree inside a shadow root and delete its focused row. When focus falls back to the host and the shadow root has no focused element, useRemovedRowFocus checks the detached row's document. The document still reports the host, so recovery is skipped and the surviving row does not get focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRemovedRowFocus.ts
- size: function
- cause: focus recovery loses the original shadow focus root
- confidence: likely

## A detached measurement element loses its own declared styles
- where: packages/ui/src/createDomMeasureEnv.ts:13 (createDomMeasureEnv)
- scenario: Create an element, set its inline font-family and a custom sizing property, and measure before inserting it, as the API allows for elements not yet mounted. The browser supplies no computed declarations for the disconnected element, so family and token read as undefined even for styles declared on that element.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed style requires the element to participate in the document
- confidence: sure

## Files read

packages/ui/src/alongTrack.ts
packages/ui/src/byRank.ts
packages/ui/src/color/ColorRamp.stories.module.css
packages/ui/src/color/ColorRamp.stories.tsx
packages/ui/src/createDomFocusScope.ts
packages/ui/src/createDomMeasureEnv.ts
packages/ui/src/cursors/cursors.stories.module.css
packages/ui/src/cursors/cursors.stories.tsx
packages/ui/src/dlog.ts
packages/ui/src/drawnParentOf.ts
packages/ui/src/dropTarget.ts
packages/ui/src/focusNear.ts
packages/ui/src/fontCascade.fixtures.tsx
packages/ui/src/handles.ts
packages/ui/src/holdPointer.ts

<!-- done: 8 findings, files read: 15 -->
