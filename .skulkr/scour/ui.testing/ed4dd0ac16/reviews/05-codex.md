## Composed CSF stories receive the export name in place of their story ID
- where: packages/ui/src/testing/composeStory.tsx:69 (csf)
- scenario: A story named Primary under Buttons receives `Primary` as its context ID, while Forge derives `buttons--primary` from the module title and export name. A decorator rendering an ID-based link or data attribute exercises different output in the harness.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw export used as story ID
- confidence: sure

## Undefined CSF parameters erase inherited values in the harness
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: Meta sets `parameters.layout = 'centered'` and a story supplies `layout: undefined` from an optional override. The composed decorator sees undefined while Forge's merge skips that entry and keeps centered.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undefined entries overwrite inherited parameters
- confidence: sure

## Native story controls silently drop config changes
- where: packages/ui/src/testing/composeStory.tsx:88 (native)
- scenario: A native story renders a controlled text field and calls `setConfig('label', newLabel)` on edit. The field remains at its default in the composed story, while Forge's standalone trial updates the config and rerenders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-op config setter
- confidence: sure

## Composed native stories share one config defaults object across mounts
- where: packages/ui/src/testing/composeStory.tsx:85 (native)
- scenario: A story schema supplies a fresh object on each defaults call, for example to initialize per-trial data. Rendering two instances from the same storiesOf result passes the same cached config into both initializers, and a remount still receives the original defaults object.
- evidence: read
- severity: low
- fix:
- size: line
- cause: defaults evaluated at composition time
- confidence: sure

## The font audit skips portals into existing body children
- where: packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade)
- scenario: A story portals kit text into an existing overlay root supplied by test setup. The root is in the before snapshot and outside the host, so its text can reset the font without being audited.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal discovery relies on new body children
- confidence: sure

## The font audit can stop before delayed content mounts
- where: packages/ui/src/testing/fontCascade.tsx:171 (settle)
- scenario: A story adds text after a 150 ms debounce or lazy load. Its markup matches across the first two 50 ms waits, so the audit stops and can miss a font violation or report the delayed component as unmounted.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: brief DOM stability treated as readiness
- confidence: sure

## The params text audit overlooks font changes inside row labels
- where: packages/ui/src/testing/paramsText.ts:53 (rowTexts)
- scenario: A label wrapper computes to 14px and its child span renders the label itself at 12px. The value is 14px. The walker excludes the label subtree and labelSize reads the wrapper, so both size checks pass even though the visible label is 12px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label container measured in place of its text
- confidence: sure

## Textarea default text is audited after it has been replaced by the live value
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: A textarea starts with defaultValue Notes and is then edited to Draft. The text-node pass collects Notes and the controls pass collects Draft, even though only Draft is displayed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: textarea text nodes counted as rendered text
- confidence: sure

## Relative CSS imports with whitespace inside url() fail to resolve
- where: packages/ui/src/testing/readModuleCss.ts:57 (assemble)
- scenario: A stylesheet contains `@import url( ./base.css );`, valid with whitespace around the unquoted URL. The greedy URL capture retains the trailing space and readFileSync attempts to open a path ending in a space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: trailing URL whitespace included in file path
- confidence: sure

## CSS import expansion interprets quoted CSS content as a directive
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A stylesheet uses `code::before { content: "@import './example.css';"; }` to show a code sample. The unanchored regex matches inside the string and tries to open example.css, throwing if it does not exist and corrupting the string if it does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: import matching ignores CSS string boundaries
- confidence: sure

## CSS import conditions are cut off at semicolons inside quoted values
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A relative import uses `supports(selector([data-kind="a;b"]))`. The condition captures only through the semicolon inside the attribute value, emitting a broken wrapper and leaving the tail of the directive in the output.
- evidence: read
- severity: low
- fix:
- size: function
- cause: semicolon matching ignores quoted condition values
- confidence: sure

## Select-row lookup includes ordinary buttons with the same name
- where: packages/ui/src/testing/selectRow.ts:17 (trigger)
- scenario: A real Mode select with accessible name Fill Mode sits beside a regular button named Edit Mode. The regular button has no aria-labelledby so it passes the fallback filter, and trigger throws that there are two select rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: name suffix used without checking trigger semantics
- confidence: sure

## Selecting a row option fails when another listbox is present
- where: packages/ui/src/testing/selectRow.ts:27 (pick)
- scenario: A page has a persistent listbox next to the Mode picker. After the picker opens, screen.getByRole('listbox') sees both and throws before choosing the requested option.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: options queried from an unscoped listbox
- confidence: sure

## The visibility probe treats fully transparent text as drawn
- where: packages/ui/src/testing/shown.ts:9 (shown)
- scenario: A faded-out panel stays mounted with opacity zero and normally sized boxes. Its descendants pass shown and participate in the text audits despite being invisible to the reader.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ancestor opacity ignored
- confidence: sure

## The visibility probe rejects thin inline boxes that cannot clip overflow
- where: packages/ui/src/testing/shown.ts:12 (shown)
- scenario: A regular inline span has overflow:hidden and one pixel of width, with a glyph that paints beyond its box. Overflow does not clip a non-replaced inline box, but shown rejects the glyph solely from the width and computed overflow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assumes overflow clips every box type
- confidence: sure

## A sweep can leave a pressed gesture behind when hit testing fails
- where: packages/ui/src/testing/sweep.ts:27 (sweepAcross)
- scenario: Pointerdown changes the layout so the next precomputed point is offscreen. fireAt throws on the move and skips pointerup, leaving any document drag listeners and press state until another cleanup path runs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release is skipped on a mid-gesture failure
- confidence: sure

## Synthetic sweep moves report a button transition on every move
- where: packages/ui/src/testing/sweep.ts:15 (fireAt)
- scenario: A drag listener checks pointermove.button for a changed button. Sweep moves report 0, which represents a primary button transition, even though the only change is position and a real move reports -1 with buttons still 1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: down-event button reused on move events
- confidence: sure

## The teardown interaction budget can poke the same element twice
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story renders four sibling buttons directly into its host. The first button is both firstElementChild and the first selector match. It is clicked twice and the fourth button is never exercised, so a leak reachable through it goes undetected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate target consumes a slot
- confidence: sure

## Teardown can accept a first-mount DOM leak as its baseline
- where: packages/ui/src/testing/teardown.tsx:95 (describeTeardown)
- scenario: A component creates a body portal root only when the ID is absent, then neglects to remove it on unmount. The first cycle leaks it, the second finds and reuses it, and the two DOM snapshots match even though the fixture left a node behind.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: DOM baseline captured after first teardown
- confidence: sure

## The params fixtures omit supported list and action control variants
- where: packages/ui/src/testing/paramsText.ts:77 (LEAVES_BY_KIND)
- scenario: The size audit uses the fixture to draw each built-in control. Its only list is a numeric list without a control override, and its only action is a text button. Regressions specific to the string list with control tokens or an icon-only action never exercise those render paths in the fixture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: kind coverage omits control variants
- confidence: sure

## Valid select values beginning with About make their own triggers unreachable
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A Mode select has the displayed value About face, giving its trigger the accessible name About face Mode. The negative lookahead rejects it before the lookup can check that it references the actual Mode label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: help-button exclusion also applies to selected values
- confidence: sure

## Composed CSF stories preserve undefined arg keys that Forge removes
- where: packages/ui/src/testing/composeStory.tsx:65 (csf)
- scenario: A story render uses Object.hasOwn(args, 'label') to decide whether to display its label and an optional story override sets label to undefined. The composed story finds the key while Forge removes it from the render context.
- evidence: read
- severity: low
- fix:
- size: line
- cause: merged args retain undefined properties
- confidence: sure

## CSF export selection drops double-underscore stories Forge accepts
- where: packages/ui/src/testing/composeStory.tsx:110 (storiesOf)
- scenario: A CSF module explicitly includes a fixture story exported as __Example. Forge's loader excludes specific reserved exports and honors the include list, while the harness skips __Example before checking that list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prefix-wide exclusion replaces reserved names
- confidence: sure

## Files read

packages/ui/src/testing/badge.ts
packages/ui/src/testing/composeStory.tsx
packages/ui/src/testing/contextMenu.ts
packages/ui/src/testing/fontCascade.tsx
packages/ui/src/testing/geometry.ts
packages/ui/src/testing/icon.ts
packages/ui/src/testing/labViews.ts
packages/ui/src/testing/paintedContrast.ts
packages/ui/src/testing/paramsText.ts
packages/ui/src/testing/prefs.ts
packages/ui/src/testing/readModuleCss.ts
packages/ui/src/testing/selectRow.ts
packages/ui/src/testing/shown.ts
packages/ui/src/testing/sweep.ts
packages/ui/src/testing/teardown.tsx
packages/ui/src/testing/withIcons.tsx

<!-- done: 23 findings, files read: 16 -->
