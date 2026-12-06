## Drawing a button can discard the target ref
- where: packages/ui/src/components/Button/Button.tsx:223 (domButton.draw)
- scenario: Pass ordinary Button props that include an application ref and supply a distinct target ref for the layout host → the later props spread replaces the target ref, so the host never receives the element it drew.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: ref overwritten by a later props spread
- confidence: sure

## Button measurement counts spaces that its label collapses
- where: packages/ui/src/components/Button/Button.tsx:189 (buttonFaceOf)
- scenario: Measure and draw a button with the label `"Save    changes"` → the measured width includes four spaces, while the DOM label's `white-space: nowrap` collapses them to one. Leading and trailing spaces likewise contribute to measurement and disappear in the layout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button/Button.module.css
- size: function
- cause: raw React text measured without matching CSS white-space handling
- confidence: sure

## A numeric zero in an icon slot disappears
- where: packages/ui/src/components/Button/Button.tsx:189 (buttonFaceOf)
- scenario: Pass `trailingIcon={unreadCount}` on an Inbox button when the unread count is 0 → the face passes 0 to the shared truthiness check and the slot disappears, though zero is renderable React content allowed by the prop.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/button.ts
- size: line
- cause: slot presence uses truthiness
- confidence: sure

## A pressed link button gains a filled control box
- where: packages/ui/src/components/Button/Button.module.css:293 (.pressed)
- scenario: Render a link variant as an in-page toggle with `pressed={true}` → its persistent state adds a filled background and inset bevel, overriding the transparent, shadowless inline link appearance. The link's active treatment should preserve its inline text appearance.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: boxed pressed selector also matches link buttons
- confidence: sure

## The toolbar example moves focus and leaves arrow-key scrolling enabled
- where: packages/ui/src/components/Button/Button.native.stories.tsx:43 (rove)
- scenario: Press Left or Right on a toolbar button inside a horizontally scrollable story host → the handler moves focus but leaves the same key's browser default enabled, so the scroll container can also move. A key consumed for toolbar navigation should suppress default scrolling.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handled keys do not call preventDefault
- confidence: likely

## The Button lab ignores the Variant control on its initial target
- where: packages/ui/src/components/Button/lab/ButtonLabView.tsx:21 (Target)
- scenario: Open the lab on its default Segmented target and select Ghost or Solid → the preview still renders the same SegmentedBar with the same props. The Variant control remains available and gives no indication that it only applies to the Button target.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx
- size: function
- cause: unconditional control feeds only the button branch
- confidence: sure

## The glass body controls silently do nothing on a neutral solid button
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx:25 (Lab)
- scenario: Select Button and Solid, then change Top α, Upper α, or Equator tint → the lab supplies those variables, but the neutral gradient uses fixed 25%, 10%, and 90% stops. Export still emits the changed declarations despite the neutral solid look staying the same.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.module.css, packages/ui/src/components/Button/lab/buttonLabConfig.ts
- size: function
- cause: lab exposes knobs the neutral body never reads
- confidence: sure

## Segmented lab exports tune Button instead of SegmentedBar
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:110 (exportDeltas)
- scenario: Leave the target at Segmented, increase Height to 40 and Top α to 60%, then export → the preview uses explicit SegmentedBar height and inherited glass variables, but the export tells the user to edit Button's .size_md and .button declarations. Pasting that result changes buttons and leaves the segmented control untouched.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/lab/ButtonLabView.tsx, packages/ui/src/components/Segmented/segmentedControl.module.css
- size: design
- cause: export uses the Button selector map for every target
- confidence: sure

## A magnified lab preview can hide both ends of the control
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:13 (.stage)
- scenario: Choose a 64px button and 6× zoom → the button paints 384px high, but scale does not increase its layout height, so the stage remains at its minimum height and clips the top and bottom. Longer labels also clip horizontally with no scroll access.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLabView.tsx
- size: function
- cause: transform magnification inside a fixed minimum stage with hidden overflow
- confidence: sure

## Pressing a button can bring back specular gloss disabled by its theme
- where: packages/ui/src/components/Button/Button.module.css:183 (.variant_solid[data-stance='confirm']:active::before)
- scenario: Use a theme with `--wzl-gloss: 1` and `--wzl-button-gloss: 0`, then press a solid button → its hidden highlight appears during the press because both active rules replace the opacity without applying the button gloss override.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active opacity drops the per-button gloss multiplier
- confidence: sure

## A disabled button with a reason still runs a native click capture handler
- where: packages/ui/src/components/Button/Button.tsx:162 (Button)
- scenario: Render a button with `disabled`, a `disabledReason`, and `onClickCapture={() => save()}` → clicking it still invokes save in capture. Button passes the native capture handler into ButtonTooltip, which keeps the DOM button enabled for tooltip access and replaces only the bubbling click callback. The held button should suppress the activation handler just as it suppresses onClick.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/buttonTooltip.tsx
- size: function
- cause: held-state handler filtering omits capture-phase press handlers
- confidence: sure

## Empty conditional children leave a phantom label gap
- where: packages/ui/src/components/Button/Button.tsx:181 (rendersNothing)
- scenario: Render an aria-labeled button with a leading icon and children such as `<>{showLabel && 'Add'}</>` while showLabel is false → Button adds an empty label slot and the flex gap next to it, shifting the icon left of center. Passing the false expression directly produces no label slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty-child detection checks only the outer node
- confidence: sure

## A wrapped SVG icon uses its intrinsic size instead of the measured slot size
- where: packages/ui/src/components/Button/Button.module.css:314 (.size_sm .iconSlot > svg)
- scenario: Pass `leadingIcon={<span><Icon name={glyph} /></span>}` to a small button → the descendant SVG retains Icon's 20px width and height while domButton.measure allocates a 12px icon. The button and following label are wider or offset from the layout returned to the caller.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only direct SVG children get the slot dimensions
- confidence: sure

## Labels supplied by a React component can measure as zero width
- where: packages/ui/src/components/Button/Button.tsx:189 (buttonFaceOf)
- scenario: Pass `<LocalizedSaveLabel />` as children, where the component returns the localized Save text → nodeText sees no children prop on the element and measures an empty string, while Button renders the label at its full width. A layout host using the returned width allocates only the button's padding.
- evidence: read
- severity: medium
- fix: packages/ui/src/nodeText.ts
- size: design
- cause: label text is inferred from element props without observing rendered output
- confidence: sure

## Measured part positions are reversed from the DOM in right-to-left layouts
- where: packages/ui/src/components/Button/Button.tsx:221 (domButton.measure)
- scenario: Place a button with a leading icon and Arabic text under `dir="rtl"` → the flex row puts the leading icon at the right, while the layout's part rectangles still put it at the left. A caller using those rectangles to align an overlay with the icon gets the opposite side.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomMeasureEnv.ts, packages/ui-logic/src/button.ts, packages/ui-logic/src/measure.ts
- size: design
- cause: DOM direction is lost at the shared measurement boundary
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

<!-- done: 15 findings, files read: 15 -->
