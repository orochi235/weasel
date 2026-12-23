## A curved label loses inherited text-fill colors
- where: packages/ui/src/components/Along/runText.module.css:8 (descendant text-fill reset)
- scenario: Style a curved tab's label wrapper with an inherited -webkit-text-fill-color and a different color. The source becomes transparent and the SVG copy takes currentColor. The same reset changes the fill of unbent descendants that inherit the wrapper's text-fill color.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runText.ts
- size: design
- cause: original text fill replaced with currentColor
- confidence: sure

## Curved labels discard significant spaces
- where: packages/ui/src/components/Along/runText.ts:157 (linesIn)
- scenario: Give a curved button label white-space: pre-wrap and a multiline string containing multiple spaces between words on its second line. The HTML reserves their full width, but the SVG whitespace rules can collapse them when drawing the copy. The copy then has different word positions despite being centered on the original line's box.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runText.module.css
- size: function
- cause: unconditional trimming of visual lines
- confidence: sure

## Curved labels drift when their layout changes without a mutation
- where: packages/ui/src/components/Along/runText.ts:57 (useRunText)
- scenario: Put a label in a fixed-size curved button and use a media query to change its font size or padding at a viewport breakpoint while the run and item border box stay fixed. The copied glyphs inherit the new font, but their path still uses the old baseline and center. No watched DOM mutation, font load, or item resize triggers a redraw.
- evidence: read
- severity: medium
- size: design
- cause: invalidation excludes CSS-only layout changes
- confidence: likely

## The straight text shadow can remain behind the curved copy
- where: packages/ui/src/components/Along/runText.ts:109 (bendText)
- scenario: Style a curved button label with text-shadow. Hiding the source with transparent text fill leaves its shadow in place and the SVG copy inherits the text-shadow, so the old straight shadow remains behind the curved glyphs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runText.module.css
- size: function
- cause: only the source fill is hidden
- confidence: likely

## Replacing the run root leaves label observers on the old element
- where: packages/ui/src/components/Along/runText.ts:57 (useRunText)
- scenario: Replace the row DOM element under the same ref, as in the root-replacement sequence in useRunScroll.test.tsx. The layout effect initially redraws the replacement, but the mutation observer still watches the detached root. A child that later updates its label locally can leave the visible curved copy showing the old text.
- evidence: read
- severity: medium
- size: function
- cause: observation keyed by ref identity
- confidence: sure

## Replacing a slot host root leaves independent slot mutations unwatched
- where: packages/ui/src/components/Along/runSlots.ts:138 (useRunSlotHost)
- scenario: Replace a host's DOM element while retaining its ref object, then let a child collection commit a reorder of the same tab elements without rerendering the host. The observer still watches the old root. The new order is never read, and the existing slots keep their old visual positions even though their document and keyboard order changed.
- evidence: read
- severity: medium
- size: function
- cause: mutation observation keyed by ref identity
- confidence: sure

## Replacing the run root loses gap updates from the new root
- where: packages/ui/src/components/Along/useItemLengths.ts:111 (useRunGap)
- scenario: Replace the row element under its existing ref, then toggle a density attribute on the replacement so its column-gap changes with fixed-size items. The commit reads the gap once, but the resize and attribute watchers are still on the old root. The replacement keeps its previous spacing until another host commit.
- evidence: read
- severity: medium
- size: function
- cause: resize and style subscriptions keyed by ref identity
- confidence: sure

## CSS direction changes can leave the run in the old reading order
- where: packages/ui/src/components/Along/useRowRun.ts:34 (dirChangesIn)
- scenario: Switch an ancestor between CSS classes that set direction: ltr and direction: rtl without committing the curved tab list itself. The straight layout and computed direction update, but the curved list stays in its previous order because the observer only reacts to dir attribute changes.
- evidence: read
- severity: medium
- size: design
- cause: watches HTML dir only despite reading CSS direction
- confidence: sure

## A touch drag dead zone persists after reversing at the scroll limit
- where: packages/ui/src/components/Along/useRunScroll.ts:191 (scrollDrag)
- scenario: With 60 px of scroll range, drag 100 px toward the end in one press, then reverse by 20 px. The row stays at 60 because the desired position is still 80. The first 40 px of reversal are lost even though the finger is moving back into scrollable territory.
- evidence: read
- severity: medium
- size: function
- cause: clamped offset does not rebase drag travel
- confidence: sure

## A drag can jump a near-complete arc when it reaches the other endpoint
- where: packages/ui/src/components/Along/useRunScroll.ts:246 (positionAt)
- scenario: On the 185° to 175° arc in useRunScroll.test.tsx, continue that test's drag from 170° through 185° and onto 186°. In the gap, the pointer is read beyond the endpoint it left. Once the point falls just inside the other end, the interior early return switches branches and jumps nearly the full run length in one move, potentially taking the row to the opposite scroll limit.
- evidence: read
- severity: medium
- size: design
- cause: continuity heuristic applies only in the gap
- confidence: sure

## A nested non-scrolling item can suppress touch panning outside the scroll band
- where: packages/ui/src/components/Along/runRow.module.css:59 (scrolling touch-action rule)
- scenario: A scrolling row contains a nested curved row whose items hang outside the outer band. The descendant selector applies touch-action: none to the inner row's items merely because the outer row scrolls. Where an inner item owns its press, the outer scroll handler declines it, but browser panning is still suppressed by the outer rule.
- evidence: read
- severity: low
- size: design
- cause: touch-action selector crosses run boundaries
- confidence: likely

## Center-overflow text is laid on the arc instead of the item's tangent
- where: packages/ui/src/components/Along/runText.ts:254 (lay)
- scenario: Place a curved Jog or a center-overflow Bar on a short circular arc so an end item's center sits past the endpoint. useRunRow lays the button on the straight extension. The label projects back to the underlying circle and lays its glyphs on a circular offset path, so it can bend away from the button face instead of following the tangent used for the item.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: text reprojection does not use the item's past-end placement mode
- confidence: sure

## Files read
packages/ui/src/components/Along/onRun.module.css
packages/ui/src/components/Along/placeOnRun.ts
packages/ui/src/components/Along/rowRun.ts
packages/ui/src/components/Along/runBend.ts
packages/ui/src/components/Along/runRow.module.css
packages/ui/src/components/Along/runSlots.ts
packages/ui/src/components/Along/runText.module.css
packages/ui/src/components/Along/runText.ts
packages/ui/src/components/Along/useBoxShape.ts
packages/ui/src/components/Along/useItemLengths.ts
packages/ui/src/components/Along/useRowRun.ts
packages/ui/src/components/Along/useRunRow.tsx
packages/ui/src/components/Along/useRunScroll.ts

<!-- done: 12 findings, files read: 13 -->
