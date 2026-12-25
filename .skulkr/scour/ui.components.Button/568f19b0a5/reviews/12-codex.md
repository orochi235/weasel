## A pressed ghost toggle changes foreground and loses its pressed bevel on hover
- where: packages/ui/src/components/Button/Button.module.css:257 (graded ghost hover rule)
- scenario: Hover a pressed ghost button with a grade. Its pressed background remains, but the hover rule replaces the pressed bevel with a grade-colored outline and changes the foreground. The held-toggle exclusion above only protects the hover background.
- evidence: read
- severity: low
- size: line
- cause: the grade hover selector outranks the held treatment and lacks its exclusion
- confidence: sure

## The FullWidth story can render an unnamed icon-only button
- where: packages/ui/src/components/Button/Button.stories.tsx:206 (FullWidth.render)
- scenario: Turn on the published iconOnly control in FullWidth. The custom renderer spreads the resulting args directly into Button and bypasses the meta renderer that supplies an accessible name. The default Submit child is still visible, but the demo no longer exercises the documented icon-only setup, and clearing children leaves the button unnamed.
- evidence: read
- severity: low
- size: function
- cause: custom story rendering bypasses icon-only argument normalization
- confidence: sure

## Measuring a generator label consumes the content that draw needs
- where: packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)
- scenario: Give a DomButtonState a generator yielding two text fragments and call measure followed by draw on that state. Measure consumes the generator into a local array and measures the text. Draw receives the original exhausted generator, so the DOM renders no text. The measured and drawn label should agree.
- evidence: read
- severity: medium
- size: design
- cause: single-use children normalization is local to each operation
- confidence: sure

## Icon-only buttons accept side icons and width options that they ignore
- where: packages/ui/src/components/Button/Button.tsx:64 (ButtonIconOnly)
- scenario: Convert a button with leadingIcon and fullWidth to iconOnly, supply aria-label, and remove its text children. The props type still accepts both options. The icon-only face takes its icon solely from children, and the boxed icon-only width rule wins over fullWidth, leaving an empty square.
- evidence: read
- severity: low
- size: design
- cause: the icon-only variant inherits options that only apply to labeled buttons
- confidence: sure

## Per-button sizing styles affect drawing and are ignored by measurement
- where: packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)
- scenario: Give a measured Button a standard React style such as fontSize: 24 on its Save label. Draw forwards that style to the button, and its label inherits the larger font size. Measure still reads the theme font-size token from the environment, so the predicted label width and baseline describe the smaller font.
- evidence: read
- severity: medium
- size: design
- cause: drawing merges per-instance styles while measurement only reads theme tokens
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

<!-- done: 5 findings, files read: 11 -->
