## Passing native HTML content to Button throws during rendering
- where: packages/ui/src/components/Button/Button.tsx:174 (Button)
- scenario: Render `<Button dangerouslySetInnerHTML={{ __html: 'Save' }} />`. The public native props accept the attribute and Button forwards it, then supplies a children array even when there are zero parts. React rejects the combination. The documented pass-through accepts HTML content but cannot render it.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: forwarded HTML conflicts with unconditional children
- confidence: sure

## A flat button sheen setting is ignored during a solid button press
- where: packages/ui/src/components/Button/Button.module.css:183 (solid active sheen selectors)
- scenario: In a glossy theme, set `--wzl-button-gloss: 0` to suppress the specular sheen. Both neutral and confirming solid buttons display sheen while held down, although the theme's button-specific opacity setting should keep it off.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: active opacity rules omit the button gloss multiplier
- confidence: sure

## A pointer press on a ghost button keeps its hover background
- where: packages/ui/src/components/Button/Button.module.css:245 (ghost hover and active selectors)
- scenario: Hover an enabled unpressed ghost button and hold the mouse button down over it. The hover rule's extra `:not(.pressed)` gives it higher specificity than the active rule, so the background stays at the hover surface instead of switching to the pressed surface.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: hover selector outranks active selector
- confidence: sure

## Arrow-key navigation in the toolbar story leaves the browser's scroll action enabled
- where: packages/ui/src/components/Button/Button.native.stories.tsx:37 (RovingToolbar)
- scenario: Use Left or Right on the toolbar in a horizontally scrollable story host. The handler moves the focus and leaves the arrow key's default action enabled, so the same keystroke can also scroll the host. Handled toolbar navigation keys should only move focus.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: handled key leaves its default action enabled
- confidence: sure

## Segmented lab exports put changes in a Button stylesheet the previewed control never reads
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)
- scenario: Leave the target at its default Segmented setting, change Top α or Height, and export. The result tells the user to update Button's `.button` or `.size_md`. Applying it changes buttons while the segmented bar keeps its own gradient fallbacks and height. The export should reproduce the selected target's tuning.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/lab/ButtonLabView.tsx, packages/ui/src/components/Segmented/segmentedControl.module.css
- size: function
- cause: target-independent export destinations
- confidence: sure

## The lab exports glass settings that have no effect on the selected button variant
- where: packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)
- scenario: Select Button → Solid (neutral), change Top α from 45% to 80%, and export. The neutral gradient has a hard-coded first stop and the preview never changes, but the export changes `--btn-top-alpha`, which a confirming button reads. The lab should distinguish settings the selected variant can preview and ship.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/lab/ButtonLab.stories.tsx
- size: function
- cause: glass knobs and export ignore the selected variant
- confidence: sure

## The lab's Grid backdrop displays horizontal stripes only
- where: packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:64 (grid rule)
- scenario: Select Grid in the backdrop picker. The first gradient paints opaque horizontal bands over the entire stage, hiding the vertical lines in the second gradient. Both axes should be visible for a grid.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: opaque background layer covers the crossing lines
- confidence: sure

## Confirming solid buttons bypass the resolved grade and stance accent
- where: packages/ui/src/components/Button/Button.module.css:132 (solid confirm rules)
- scenario: Give a confirming solid button `grade="danger"` with no tint, or use a theme that provides a confirm stance accent. The generated rules resolve that hue into `--_s-accent`, but the solid fill uses `--wzl-accent` at rest and during a press. The confirmation stays at the theme's general accent instead of following the documented color precedence.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: confirm gradients bypass the generated accent
- confidence: sure

## Multiple native story instances share the same disclosure and form IDs
- where: packages/ui/src/components/Button/Button.native.stories.tsx:21 (DisclosureTrigger), packages/ui/src/components/Button/Button.native.stories.tsx:65 (FormSubmitter)
- scenario: Render a second inline Forge trial or live copy of either story in the same document. Both disclosure buttons refer to the same ID, so the second button's ARIA relationship can resolve to the first panel. Both sets of external submitters refer to the first matching form, so activating a button in the second instance submits the first instance's form. Each story instance needs its own IDs.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: document-wide IDs hard-coded inside reusable stories
- confidence: sure

## Empty arrays of conditional children leave a phantom label gap
- where: packages/ui/src/components/Button/Button.tsx:181 (rendersNothing)
- scenario: Supply a leading icon and children such as `{[showLabel && 'Save']}` with `showLabel=false`. React produces no label content, but Button emits an empty label slot and both layout paths reserve an extra gap. Passing the equivalent bare `false` correctly omits the slot.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: empty-child detection only checks top-level scalars
- confidence: sure

## A zero passed in a regular button's icon slot disappears
- where: packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)
- scenario: Use `trailingIcon={count}` for a compact numeric count and let it reach zero. A positive count renders, but zero is passed through to the shared parts helper, whose truthiness check omits the slot. Zero is a renderable React node and should stay visible.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/button.ts
- size: line
- cause: icon presence checked by truthiness
- confidence: sure

## Button measurement counts whitespace that its DOM label collapses
- where: packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)
- scenario: Measure and draw a regular button with the label `'Save  changes'` using the DOM measure environment. Canvas measures both spaces from the raw label, while CSS `white-space: nowrap` draws a single space. The measured width and the drawn width disagree even with identical font and theme settings.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: raw label text measured before CSS whitespace collapsing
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
