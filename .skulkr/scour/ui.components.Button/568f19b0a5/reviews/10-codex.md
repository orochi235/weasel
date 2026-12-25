## Link buttons cannot wrap with the surrounding prose
- where: packages/ui/src/components/Button/Button.module.css:267 (.variant_link)
- scenario: Place a link button labeled “Show advanced options” near the end of a line in a narrow paragraph. The native button remains an atomic inline control, so the words cannot continue on the next line as part of that paragraph's line boxes. The entire control moves to the next line or wraps inside its own box, despite the variant's running-text contract.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: design
- cause: native button has an independent formatting context
- confidence: likely

## The icon-only control strips accessible names in custom stories
- where: packages/ui/src/components/Button/Button.stories.tsx:132 (Sizes.render)
- scenario: Enable the exposed iconOnly control in Sizes. Both buttons enter icon mode, where the label slot is omitted, but neither receives aria-label. The default meta renderer supplies a name, but the story's render override bypasses it. The same issue affects the unnamed buttons in the other custom renderers that spread args.
- evidence: read
- severity: low
- fix:
- size: function
- cause: name fallback only runs in the default renderer
- confidence: sure

## Removing a row drops keyboard focus
- where: packages/ui/src/components/Button/Button.close.stories.tsx:52 (CloseRemovingRows.Wrap)
- scenario: Tab to Remove Drop shadow and press Enter. Its row and the focused button unmount, leaving focus on the document instead of on the surviving Remove Blur button. The example loses the keyboard user's place after each removal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focused row removed without focus handoff
- confidence: sure

## Measuring a one-shot label consumes it before drawing
- where: packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)
- scenario: Use a generator yielding “Save” and “ draft” as the children of a DomButtonState, then measure and draw that same state. The code explicitly supports normalizing generator labels, but measure saves the materialized array only locally. Draw receives the exhausted generator and renders an empty label where measure reserved space for “Save draft”.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: normalization is local to measure
- confidence: sure

## Per-button sizing styles are dropped during measurement
- where: packages/ui/src/components/Button/Button.tsx:230 (domButton.measure)
- scenario: Set the documented CSS override --wzl-button-h to 40px in an individual button's style and measure with createDomMeasureEnv on its themed root as documented. Measurement reads the root's normal control height while draw merges the override onto the button and CSS draws it 40px tall. The measured row can reserve too little space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement reads environment tokens without per-button overrides
- confidence: sure

## Labels containing hidden text measure as if it were visible
- where: packages/ui/src/components/Button/Button.tsx:181 (buttonFaceOf)
- scenario: Measure a button whose children are a fragment containing “Save” and a native span with hidden set containing “ as draft”. The span passes the opaque-element check and nodeText includes its text. The default measurement reserves width for “Save as draft” while draw shows only “Save”.
- evidence: read
- severity: low
- fix: packages/ui/src/nodeText.ts
- size: function
- cause: text extraction ignores native visibility
- confidence: sure

## Files read

packages/ui/src/components/Button/Button.close.stories.module.css
packages/ui/src/components/Button/Button.close.stories.tsx
packages/ui/src/components/Button/Button.module.css
packages/ui/src/components/Button/Button.native.stories.module.css
packages/ui/src/components/Button/Button.native.stories.tsx
packages/ui/src/components/Button/Button.stories.module.css
packages/ui/src/components/Button/Button.stories.tsx
packages/ui/src/components/Button/Button.tsx
packages/ui/src/components/Button/closeButtonProps.tsx
packages/ui/src/components/Button/index.ts
packages/ui/src/components/Button/variantIcons.ts

<!-- done: 6 findings, files read: 11 -->
