## Pressing a solid Button restores a disabled sheen
- where: packages/ui/src/components/Button/Button.module.css:183 (solid active sheen selectors)
- scenario: Set `--wzl-button-gloss: 0` on a solid Button in a glossy theme and hold it down. The sheen appears for the duration of the press, even though the button-specific opacity override calls for zero sheen throughout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active opacity omits the button gloss multiplier
- confidence: sure

## Button consumes single-use iterable labels before rendering them
- where: packages/ui/src/components/Button/Button.tsx:152 (Button)
- scenario: Supply a generator of label fragments as children. Building the face runs nodeText, which exhausts the generator. The label slot then gives React the exhausted generator, so its text and accessible name are missing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text extraction consumes the same iterable used for rendering
- confidence: sure

## Native Button stories reuse IDs across mounted instances
- where: packages/ui/src/components/Button/Button.native.stories.tsx:65 (FormSubmitter)
- scenario: Mount two copies of FormSubmitter in one document and click Save in the second. Both forms are named native-order, so the second button submits the first form and updates the first story's status. DisclosureTrigger likewise assigns both triggers the same aria-controls target when mounted twice.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded IDs for instance-specific targets
- confidence: sure

## The icon-only story control can produce an unlabeled button
- where: packages/ui/src/components/Button/Button.stories.tsx:29 (Button story metadata)
- scenario: In the Loading story, enable the iconOnly control. Its Saving… child stops supplying text because the spinner takes the icon-only slot, and the story supplies no aria-label. The resulting busy button has no accessible name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: boolean story control bypasses the conditional aria-label requirement
- confidence: sure

## Segmented Button Lab exports changes to Button rules
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:110 (exportDeltas)
- scenario: Leave the lab on its default Segmented target and tune Height or Top α. The copied CSS assigns values to Button's .size_md or .button. Those rules are absent from the SegmentedBar, so the exported changes cannot reproduce the tuned segmented control.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/lab/ButtonLabView.tsx, packages/ui/src/components/Segmented/segmentedControl.module.css
- size: design
- cause: exporter shares Button selector and property mappings between targets
- confidence: sure

## The default Segmented lab ignores the Label and Variant controls
- where: packages/ui/src/components/Button/lab/ButtonLabView.tsx:24 (Target)
- scenario: Open the lab and change Label or switch Variant from Confirm to Ghost while Component is Segmented. Both previews continue to show the fixed One, Two and Three labels with the same style, although both controls are still exposed as applicable. The button-only hint lists only Radius, Pad x and Weight.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx, packages/ui/src/components/Button/lab/buttonLabConfig.ts
- size: function
- cause: segmented render path ignores controls shared by the schema
- confidence: sure

## The Grid backdrop renders as horizontal stripes
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:64 (.grid)
- scenario: Choose Grid in the lab. Its fully opaque horizontal gradient is painted over the vertical gradient, so the vertical stripes never show and the grid cannot be previewed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opaque background layer covers the second axis
- confidence: sure

## Measuring a component label can reserve no text width
- where: packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)
- scenario: Give domButton a label such as `<SaveLabel />` where SaveLabel renders the translated text “Save changes”. The draw path renders the text, but the measure path reads the element's absent children prop and measures an empty string, leaving only the padding in the reported width.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measuring element props cannot recover text rendered by a component
- confidence: sure

## Non-SVG icons can draw wider than the Button measure allocates
- where: packages/ui/src/components/Button/Button.module.css:313 (size-specific SVG selectors)
- scenario: Pass `leadingIcon={<img width={24} height={24} alt="" src="save.png" />}` to a medium Button. The DOM reserves a 24px icon slot, while domButton.measure allocates the 14px icon token. The measured total width and the measured label position differ from the draw result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement uses fixed icon dimensions while CSS only applies them to direct SVG children
- confidence: sure

## Button Lab shape exports can break measure and draw agreement
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:95 (SHIPS_AS)
- scenario: Tune a medium Button's Height to 40px and ship the generated replacement for the .size_md declaration. An unoverridden DOM button becomes 40px tall, but domButton.measure still resolves the default control-height token at 28px because it cannot read the new private CSS fallback. Pad x, Font size and Weight have the same split when their exported private defaults change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.module.css, packages/ui-logic/src/button.ts
- size: design
- cause: export changes private CSS fallbacks independently of the metrics
- confidence: sure

## The Button Lab exports glass changes its selected Button never previews
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:109 (exportDeltas)
- scenario: Select Button and Solid and change Top α. The neutral solid ramp uses a hard-coded 25% foreground mix, so the preview stays the same, yet Export deltas emits a new --btn-top-alpha value that changes the confirming button. In Ghost, the glass and depth controls likewise export changes to boxed variants while the selected preview has no glass.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx, packages/ui/src/components/Button/lab/ButtonLabView.tsx
- size: function
- cause: exporter filters by component but ignores the selected button variant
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
packages/ui/src/components/Button/lab/ButtonLab.stories.module.css
packages/ui/src/components/Button/lab/ButtonLab.stories.tsx
packages/ui/src/components/Button/lab/ButtonLabView.tsx
packages/ui/src/components/Button/lab/buttonLabConfig.ts
packages/ui/src/components/Button/variantIcons.ts

<!-- done: 11 findings, files read: 15 -->
