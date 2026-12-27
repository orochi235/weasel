## Disabled stylesheets become active in captures

- where: packages/forge/src/shell/captureLive.ts:65 (liveSheetCss)
- scenario: A story disables a loaded theme stylesheet through CSSStyleSheet.disabled. Its rules remain readable, so the capture includes and applies them even though the live story has switched themes.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: stylesheet enabled state ignored
- confidence: sure

## Scrolled captures move sticky headers out of view

- where: packages/forge/src/shell/captureLive.ts:198 (keepScroll)
- scenario: Scroll a list with a direct position:sticky header and top:0. The live header stays at the top of the scrollport. The cloned scrollport starts at zero, and the unconditional negative translate moves the header by the full scroll offset along with the rows.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: uniform scroll offset ignores sticky positioning
- confidence: sure

## Conditional imports using declaration syntax lose their rules

- where: packages/forge/src/shell/captureLive.ts:77 (importedCss)
- scenario: A loaded stylesheet uses `@import url("grid.css") supports(display: grid)`. The import accepts the bare declaration inside supports(), but the capture writes it as `@supports display: grid{…}`, an invalid conditional rule. A browser displaying the imported grid styles drops the corresponding rules from the picture.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: import condition syntax reused as a supports rule prelude
- confidence: sure

## Image capture changes the intrinsic size of density-selected images

- where: packages/forge/src/shell/captureLive.ts:168 (keepImage)
- scenario: A data-URL image candidate declared with a 2x srcset descriptor is 200 pixels wide and has no explicit element width. The live image is 100 CSS pixels wide. The capture reuses the same data URL as src and removes srcset, so the image becomes 200 CSS pixels wide and can reflow adjacent content. The rasterization path for ordinary URL candidates uses the density-corrected natural dimensions.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: density descriptor discarded on data URL shortcut
- confidence: sure

## Canvas captures ignore object fitting

- where: packages/forge/src/shell/captureLive.ts:127 (CANVAS_BACKGROUND)
- scenario: A 2:1 drawing buffer is shown in a square canvas styled with object-fit:contain. The live picture preserves its aspect ratio and leaves space above and below it. The capture substitutes a background layer sized 100% 100%, which stretches the drawing to fill the square.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: bitmap background always fills the content box
- confidence: sure

## A document rule can still change direction inside flattened shadow content

- where: packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)
- scenario: An RTL demo uses a document rule setting direction:rtl on input, and an explicitly LTR web component contains an input in its shadow root. The live input inherits LTR and the flattened baseline also inherits LTR, so restate writes no direction. The document rule now matches the flattened input, and all:revert does not cover direction, so the capture draws the input RTL.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: line
- cause: all shorthand excludes direction and unicode-bidi
- confidence: sure

## Baseline probes change the live styles they measure

- where: packages/forge/src/shell/captureBaseline.ts:42 (createBaselines)
- scenario: A workshop stylesheet uses html > head:first-child + body to set an inherited font. The hidden probe is prepended before head while the capture reads computed styles, invalidating the selector. Capture measurements and flattened descendants can then use a fallback font that the live story has never displayed.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: probes are inserted among live structural selector targets
- confidence: sure

## Flattening a custom element runs its constructor again

- where: packages/forge/src/shell/captureShadow.ts:51 (copyElement)
- scenario: Capture a story containing a registered web component whose constructor subscribes to a shared store and whose disconnectedCallback unsubscribes. cloneNode runs the custom-element constructor in the live document's registry. Its clone stays detached, so disconnectedCallback never balances the extra subscription each export adds.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: snapshot clones are created in the live custom element registry
- confidence: sure

## Shadow capture drops styled input placeholders

- where: packages/forge/src/shell/captureShadow.ts:15 (PSEUDOS)
- scenario: An empty text field inside a web component uses a shadow stylesheet to color and italicize its placeholder. The capture retains the placeholder text but removes its shadow stylesheet and emits no ::placeholder rule, so the placeholder has the browser's default styling.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: snapshot only restates before, after and marker pseudo-elements
- confidence: sure

## A late accessibility response can overwrite a newer frame failure

- where: packages/forge/src/shell/frameLink.ts:228 (receive)
- scenario: Start an accessibility audit, then receive a protocol mismatch while axe is running. setStatus publishes the frame failure, resolves the audit as failed and clears its request ID. When the outstanding axe response arrives, receive publishes it despite the missing ID, replacing the frame failure with an obsolete audit result.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: result published before pending request validation
- confidence: sure

## Breadcrumbs drop meaningful punctuation from distinct names

- where: packages/forge/src/shell/breadcrumb.ts:13 (restatesTitle)
- scenario: A component titled Languages/C has a story named C++. Both bare labels are c, so the breadcrumb presents the story as Languages > C and omits the name that distinguishes it.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: all punctuation is treated as a separator
- confidence: sure

## Explicit native appearance defeats the mixed checkbox surrogate

- where: packages/forge/src/shell/captureLive.ts:124 (LIVE_STATE_CSS)
- scenario: A story resets controls to appearance:none and explicitly restores native checkboxes with input[type=checkbox]{appearance:auto}. Its mixed checkbox is detected as native, but the document capture's zero-specificity surrogate rule loses to the checkbox rule. The serialized input has no indeterminate property, so the browser paints a normal checkbox in place of the mixed one.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: surrogate appearance loses to explicit author styling
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts

<!-- done: 12 findings, files read: 11 -->
