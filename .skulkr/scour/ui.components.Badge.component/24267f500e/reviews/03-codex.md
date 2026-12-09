## Removable badges put the label hit area on the wrong sides in RTL
- where: packages/ui/src/components/Badge/Badge.module.css:195 (.target and remove tail)
- scenario: Render a clickable removable pill with Hebrew text and `dir="rtl"` → the label starts on the right and the remove button follows it on the left, but the label is extended on the physical left and its tail on the physical right. The leading padding and the trailing area beside the remove button should activate the label on the same sides as the displayed text and button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical padding and margins on direction-dependent inline hit areas
- confidence: sure

## An outer plain or pill badge overrides the layout of an inner shaped badge
- where: packages/ui/src/components/Badge/Badge.module.css:104 (.content display)
- scenario: Use a removable square badge as content inside a plain badge → the square's own content switches from inline-flex to inline (blockified as a flex item), so its label and remove button lose the square's flex gap and baseline layout. Only the outer badge's own content should switch to inline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: descendant selector crosses nested badge boundary
- confidence: sure

## Plaque badges never receive their label text shadow
- where: packages/ui/src/components/Badge/Badge.module.css:151 (plaque content styling)
- scenario: Render `<Badge shape="plaque">Title</Badge>` → the plaque shape always supplies a compose base and Badge writes `data-shape="compose"`, so the plaque-only text-shadow selector never matches.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.tsx
- size: line
- cause: compose mode replaces the shape identifier used by the selector
- confidence: sure

## Custom padding shorthands can bypass the shape's clearance
- where: packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)
- scenario: Use `padding="var(--chip-padding)"` with `--chip-padding: 2px 12px` on a shield or another badge with nonzero shape insets → liftPadding emits a direct inline padding shorthand, which overrides the stylesheet's inset-aware padding. The shape insets should still be added as the prop documents. On a clickable removable pill, the same bypass leaves the hit area sized from the default CSS padding instead of the actual padding.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts, packages/ui/src/components/Badge/Badge.module.css
- size: design
- cause: inline shorthand bypasses shared per-side padding properties
- confidence: sure

## Changing a focused badge into a removable badge can leave the focus ring painted
- where: packages/ui/src/components/Badge/Badge.tsx:156 (Badge focus state)
- scenario: Focus a clickable badge and rerender it with an onRemove callback → the focused root button is replaced by a span containing a new, unfocused label. Removing the focused element does not reliably deliver a blur, and Badge retains its focused state across the swap, so the ring remains on an unfocused chip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus flag outlives replacement of the focused element
- confidence: likely

## A unitless zero in the padding shorthand discards the other sides
- where: packages/ui/src/components/Badge/Badge.module.css:90 (badge padding calculation)
- scenario: Render `<Badge padding="0 12px">tag</Badge>` → the top and bottom expressions become `calc(0 + 0px)`, which adds a number to a length. The whole padding declaration becomes invalid at computed-value time, losing the 12px horizontal padding as well. The shorthand should keep the horizontal padding and add any shape insets to the zero sides.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Badge/paddingSides.ts
- size: line
- cause: untyped zero interpolated into length arithmetic
- confidence: sure

## A style override can clone the badge fragments while leaving the hit area sliced
- where: packages/ui/src/components/Badge/Badge.tsx:191 (Badge break mode)
- scenario: In a narrow paragraph, render a clickable removable pill with `style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}` → the browser clones the padding and border on each fragment, but the label and remove-button layout still use the slice selectors because data-break only reflects the separate prop. Fragment ends can paint outside the label's click target.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/Badge.module.css
- size: function
- cause: fragment painting and target geometry derive break mode separately
- confidence: sure

## Badge stories expose controls that their renders ignore
- where: packages/ui/src/components/Badge/Badge.stories.tsx:22 (shared argTypes)
- scenario: Change the Shape or Label control in Baseline justification, or set Shape Params for a ribbon in Look Variant Matrix → Forge merges the shared controls into each story, but those renders hardcode the inputs or omit them, so the preview never reflects the change. The same mismatch affects PeerTints, Sizes, EdgeCases, InlineWrapping, RemovableWrapping, ComposeShowcase, and StatusPills for controls those renders omit or overwrite.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared controls inherited by renders that own the corresponding inputs
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx

<!-- done: 8 findings, files read: 4 -->
