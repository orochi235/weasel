## Pressed link buttons acquire the boxed toggle treatment
- where: packages/ui/src/components/Button/Button.module.css:293 (.pressed modifier)
- scenario: Render a link-style toggle with variant="link" and pressed={true}. The pressed rule gives the inline link a filled surface and inset bevel and replaces its accent foreground. The link variant promises an inline text treatment and needs to show its held state while keeping that treatment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: boxed pressed selector also matches links
- confidence: sure

## An icon-only link keeps the boxed button width
- where: packages/ui/src/components/Button/Button.module.css:125 (.iconOnly size rule)
- scenario: Render a link button with iconOnly and an aria-label, a combination allowed by ButtonProps. The size rule still assigns a control-height width while the link rule sets only height to auto, so the inline control reserves a boxed button's width instead of fitting its icon.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon-only width is set for all variants
- confidence: sure

## Native raw HTML content throws even with no children supplied
- where: packages/ui/src/components/Button/Button.tsx:174 (Button)
- scenario: Render <Button dangerouslySetInnerHTML={{ __html: 'Save' }} />. The native prop passes through and Button supplies an empty parts array as children. React DOM rejects the combination even though ButtonDomProps accepts the prop and a native button renders it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional React children conflict with raw HTML
- confidence: sure

## Measured labels count whitespace the DOM collapses
- where: packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)
- scenario: Measure and draw a solid button with label "Save    as". Measurement uses four spaces. The DOM's white-space: nowrap collapses them to one, giving the button a narrower label and different part positions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw text measured before CSS whitespace processing
- confidence: sure

## Non-SVG icons can make buttons wider than their measured width
- where: packages/ui/src/components/Button/Button.module.css:313 (size-specific icon slot rules)
- scenario: Use a 20px image as the leadingIcon of an md Button. Measurement reserves 14px, while the CSS sizes only direct SVG children and the slot takes the image's 20px intrinsic width. A container sized to the measurement can clip the contents.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: fixed measured icon width with content-sized DOM slot
- confidence: sure

## Pressing a solid button shows gloss even with the button gloss hook at zero
- where: packages/ui/src/components/Button/Button.module.css:183 (active gloss rules)
- scenario: Set --wzl-gloss: 1 and --wzl-button-gloss: 0 on a solid button. The specular highlight is absent at rest and appears during a press because both active rules calculate opacity without the per-button hook.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active opacity omits per-button gloss multiplier
- confidence: sure

## Segmented lab exports target Button rules
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)
- scenario: On the default Segmented target, set Height to 40px and Top α to 60%, then export. Applying the output changes Button's md height and top alpha while SegmentedBar continues using its own height and top-alpha fallback. The exported declarations should reproduce the tuned segmented preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentedControl.module.css
- size: function
- cause: both targets share Button's export mapping
- confidence: sure

## Variant and Label controls have no effect on the default lab target
- where: packages/ui/src/components/Button/lab/ButtonLabView.tsx:21 (Target)
- scenario: Open the default Segmented preview and edit Label or select Ghost. The preview keeps the fixed One, Two, and Three labels and the same variant. Both controls remain available and the note only identifies Radius, Pad x, and Weight as button-only.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx, packages/ui/src/components/Button/lab/buttonLabConfig.ts
- size: function
- cause: segmented preview ignores two shared controls
- confidence: sure

## Equator Tint changes the export without changing the neutral solid preview
- where: packages/ui/src/components/Button/Button.module.css:198 (neutral solid glass gradient)
- scenario: In the lab, select Button and Solid and move Equator Tint from 95% to 50%. The exported --btn-equator-tint changes, but the gradient continues mixing the raised surface with white at a fixed 90%, so the edit is invisible.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx, packages/ui/src/components/Button/lab/buttonLabConfig.ts
- size: function
- cause: neutral gradient hardcodes the blend exposed as a knob
- confidence: sure

## The magnified lab preview crops tall buttons within the available settings
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:14 (.stage and .zoom)
- scenario: Set Height to 64px and Zoom to 6×. The button paints 384px high, while scaling leaves its layout height at 64px and the stage clips it. The preview loses the top and bottom treatments.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLabView.tsx
- size: function
- cause: transformed preview outgrows the clipping stage
- confidence: sure

## A numeric zero in a leading or trailing icon slot disappears
- where: packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)
- scenario: Pass trailingIcon={0} to display a count after a label. Zero is a renderable ReactNode and displays as a label or an icon-only child. The trailing slot disappears because Button forwards zero as the icon value and buttonParts checks its truthiness.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/button.ts
- size: function
- cause: truthiness used to test renderable icon presence
- confidence: sure

## The gloss endpoint slider moves the endpoint in the opposite direction
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx:37 (Lab)
- scenario: On a confirm button, increase Specular gloss → Ends at from 50% to 90%. The highlight ends near 10% down the face, since the lab passes 90% straight through as a bottom inset. An endpoint of 90% should extend the highlight toward the bottom.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/buttonLabConfig.ts
- size: line
- cause: slider presents a bottom inset as an endpoint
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

<!-- done: 12 findings, files read: 15 -->
